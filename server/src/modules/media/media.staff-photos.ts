import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { storageConfigured, deleteMedia } from "../../config/storage.js";
import {
  requireUser,
  requireWedding,
  requireOrganizer,
} from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf, createSessionMiddleware } from "../auth/auth.session.js";
import { Wedding, canOrganize } from "../weddings/wedding.models.js";
import { UploadGrant, Photo } from "./media.models.js";
import { id, pageInput } from "./media.inputs.js";
import { grantData } from "./media.upload-grants.js";
import { photoData } from "./media.photo-data.js";
import { registerUploadLinkRoutes } from "./media.staff-links.js";

export function registerStaffPhotoRoutes(router: Router) {
  const staffPaths = [
    "/weddings/current/photos",
    "/weddings/current/upload-links",
  ];
  router.use(
    staffPaths,
    createSessionMiddleware(),
    requireUser,
    requireWedding,
  );
  router.get("/weddings/current/photos", async (req, res) => {
    const { page, state } = z
      .object({
        page: pageInput,
        state: z.enum(["pending", "approved", "rejected"]).default("approved"),
      })
      .strict()
      .parse(req.query);
    const wedding = res.locals.wedding as WeddingDocument;
    const organizer = canOrganize(res.locals.role);
    if (!organizer && state !== "approved")
      throw httpError(
        403,
        "FORBIDDEN",
        "Only organizers can review private photos.",
      );
    const filter = { wedding: wedding._id, state };
    const [photos, total, grants] = await Promise.all([
      Photo.find(filter)
        .select("+reviewKey")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * 24)
        .limit(24),
      Photo.countDocuments(filter),
      organizer
        ? UploadGrant.find({ wedding: wedding._id })
            .select("+nonce")
            .sort({ revoked: 1, expiresAt: -1 })
            .limit(100)
        : [],
    ]);
    res.json({
      data: {
        photos: await Promise.all(
          photos.map((photo) => photoData(photo, true)),
        ),
        total,
        page,
        pageSize: 24,
        canModerate: organizer,
        configured: storageConfigured,
        grants: await Promise.all(
          grants.map((grant) => grantData(grant, wedding.publicId)),
        ),
      },
    });
  });
  registerUploadLinkRoutes(router);
  router.patch(
    "/weddings/current/photos/:id",
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      const { action, version } = z
        .object({
          action: z.enum(["approve", "reject", "unpublish"]),
          version: z.number().int().min(0),
        })
        .strict()
        .parse(req.body);
      const wedding = res.locals.wedding as WeddingDocument;
      const photo = await mongoose.connection.transaction(async (session) => {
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
        const updated = await Photo.findOneAndUpdate(
          {
            _id: id.parse(req.params.id),
            wedding: wedding._id,
            __v: version,
            state: action === "unpublish" ? "approved" : "pending",
          },
          {
            $set: {
              state:
                action === "approve"
                  ? "approved"
                  : action === "unpublish"
                    ? "pending"
                    : "rejected",
              moderatedBy: req.session.userId,
              moderatedAt: new Date(),
              ...(action === "reject" ? { cleanupPending: true } : {}),
            },
            $inc: { __v: 1 },
          },
          { session, returnDocument: "after" },
        ).select("+reviewKey +stagingKey +abandonedKeys");
        if (!updated)
          throw httpError(
            409,
            "PHOTO_CONFLICT",
            "This photo changed. Reload before reviewing it.",
          );
        return updated;
      });
      if (action === "reject" && storageConfigured) {
        try {
          await deleteMedia([
            photo.stagingKey,
            photo.reviewKey,
            ...photo.abandonedKeys,
          ]);
          await Photo.updateOne(
            { _id: photo._id },
            { $set: { cleanupPending: false } },
          );
        } catch {
          /* Retain a retry marker instead of pretending storage deletion succeeded. */
        }
      }
      res.json({ data: await photoData(photo, action !== "reject") });
    },
  );
}
