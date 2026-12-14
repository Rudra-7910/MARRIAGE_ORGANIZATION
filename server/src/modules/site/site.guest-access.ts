import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { randomBytes } from "node:crypto";
import { Wedding } from "../weddings/wedding.models.js";
import { Guest } from "../invitations/invitation.model.js";
import { checkCsrf, createSessionMiddleware } from "../auth/auth.session.js";
import {
  requireUser,
  requireWedding,
  requireOrganizer,
} from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { accessToken, tokenHash } from "./access-token.js";
import { id } from "./site.inputs.js";

export function registerGuestAccessRoutes(router: Router) {
  // The guest grant is independent of the frozen email: previously sent messages stay immutable.
  router.use(
    "/weddings/current/guests/:id/access",
    createSessionMiddleware(),
    requireUser,
    requireWedding,
    requireOrganizer,
  );
  router.patch(
    "/weddings/current/guests/:id/access",
    checkCsrf,
    async (req, res) => {
      const guestId = id.parse(req.params.id);
      const values = z
        .object({
          version: z.number().int().min(0),
          functionIds: z.array(id).max(50),
          revoked: z.boolean(),
        })
        .strict()
        .parse(req.body);
      const wedding = res.locals.wedding as WeddingDocument;
      if (
        new Set(values.functionIds).size !== values.functionIds.length ||
        values.functionIds.some((id) => !wedding.planning?.functions.id(id))
      )
        throw httpError(
          422,
          "INVALID_INPUT",
          "Choose unique functions from this wedding.",
        );
      const nonce = randomBytes(16).toString("hex");
      const updated = await mongoose.connection.transaction(async (session) => {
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
            "Wedding access changed. Reload before saving.",
          );
        const guest = await Guest.findOne({
          _id: guestId,
          wedding: wedding._id,
          __v: values.version,
        })
          .select("+accessNonce")
          .session(session);
        if (!guest)
          throw httpError(
            409,
            "ACCESS_CONFLICT",
            "Guest access changed. Reload before saving.",
          );
        const activeNonce = guest.accessNonce || nonce;
        return Guest.findOneAndUpdate(
          { _id: guestId, wedding: wedding._id, __v: values.version },
          {
            $set: {
              invitedFunctionIds: values.functionIds,
              accessRevoked: values.revoked,
              accessNonce: activeNonce,
              accessHash: tokenHash(accessToken("guest", guestId, activeNonce)),
            },
            $inc: { __v: 1 },
          },
          { session, returnDocument: "after", runValidators: true },
        ).select("+accessNonce");
      });
      if (!updated)
        throw httpError(
          409,
          "ACCESS_CONFLICT",
          "Guest access changed. Reload before saving.",
        );
      res.json({
        data: {
          version: updated.__v,
          functionIds: updated.invitedFunctionIds.map(String),
          revoked: updated.accessRevoked,
          url: updated.accessRevoked
            ? null
            : process.env.APP_ORIGIN! +
              "/w/" +
              wedding.publicId +
              "#invite=" +
              accessToken("guest", guestId, updated.accessNonce!),
        },
      });
    },
  );
}
