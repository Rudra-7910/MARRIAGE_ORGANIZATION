import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { requireStorage } from "../../config/storage.js";
import { requireOrganizer } from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding } from "../weddings/wedding.models.js";
import { UploadGrant } from "./media.models.js";
import { accessToken, tokenHash } from "../site/access-token.js";
import { id } from "./media.inputs.js";
import { grantData } from "./media.upload-grants.js";

export function registerUploadLinkRoutes(router: Router) {
  router.get(
    "/weddings/current/upload-links/:id",
    requireOrganizer,
    async (req, res) => {
      const wedding = res.locals.wedding as WeddingDocument;
      const grant = await UploadGrant.findOne({
        _id: id.parse(req.params.id),
        wedding: wedding._id,
      }).select("+nonce");
      if (!grant) throw httpError(404, "NOT_FOUND", "Upload link not found.");
      res.json({ data: await grantData(grant, wedding.publicId, true) });
    },
  );
  router.post(
    "/weddings/current/upload-links",
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      requireStorage();
      const { days, limit } = z
        .object({
          days: z.number().int().min(1).max(365),
          limit: z.number().int().min(1).max(1000),
        })
        .strict()
        .parse(req.body);
      const wedding = res.locals.wedding as WeddingDocument;
      const grantId = new mongoose.Types.ObjectId();
      const nonce = randomBytes(16).toString("hex");
      const grant = await mongoose.connection.transaction(async (session) => {
        const authorized = await Wedding.updateOne(
          {
            _id: wedding._id,
            __v: wedding.__v,
            members: {
              $elemMatch: {
                userId: req.session.userId,
                role: { $in: ["Admin", "Organizer"] },
              },
            },
          },
          { $inc: { __v: 1 } },
          { session },
        );
        if (!authorized.matchedCount)
          throw httpError(
            409,
            "ACCESS_CONFLICT",
            "Wedding access changed. Reload and try again.",
          );
        if (
          (await UploadGrant.countDocuments({
            wedding: wedding._id,
            revoked: false,
            expiresAt: { $gt: new Date() },
          }).session(session)) >= 30
        )
          throw httpError(
            409,
            "LINK_LIMIT",
            "Revoke an unused photo link before creating another.",
          );
        const [created] = await UploadGrant.create(
          [
            {
              _id: grantId,
              wedding: wedding._id,
              nonce,
              tokenHash: tokenHash(
                accessToken("upload", grantId.toString(), nonce),
              ),
              expiresAt: new Date(Date.now() + days * 86400000),
              limit,
              createdBy: req.session.userId,
            },
          ],
          { session },
        );
        return created!;
      });
      res
        .status(201)
        .json({ data: await grantData(grant, wedding.publicId, true) });
    },
  );
  router.delete(
    "/weddings/current/upload-links/:id",
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      const wedding = res.locals.wedding as WeddingDocument;
      await mongoose.connection.transaction(async (session) => {
        const authorized = await Wedding.updateOne(
          {
            _id: wedding._id,
            __v: wedding.__v,
            members: {
              $elemMatch: {
                userId: req.session.userId,
                role: { $in: ["Admin", "Organizer"] },
              },
            },
          },
          { $inc: { __v: 1 } },
          { session },
        );
        if (!authorized.matchedCount)
          throw httpError(
            409,
            "ACCESS_CONFLICT",
            "Wedding access changed. Reload and try again.",
          );
        const grant = await UploadGrant.updateOne(
          { _id: id.parse(req.params.id), wedding: wedding._id },
          { $set: { revoked: true }, $inc: { __v: 1 } },
          { session },
        );
        if (!grant.matchedCount)
          throw httpError(404, "NOT_FOUND", "Upload link not found.");
      });
      res.json({ data: null });
    },
  );
}
