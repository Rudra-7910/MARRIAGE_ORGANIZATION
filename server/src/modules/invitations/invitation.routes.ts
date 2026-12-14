import { requireUser } from "../../middleware/wedding-access.js";
import { randomBytes } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { accessToken, tokenHash } from "../site/access-token.js";
import { httpError } from "../../middleware/error-handler.js";
import { createSessionMiddleware } from "../auth/auth.session.js";
import { Wedding } from "../weddings/wedding.models.js";
import { Guest } from "./invitation.model.js";
import { sendWithResend } from "./invitation.email.js";
import type { EmailSender } from "./invitation.email.js";
import { registerGuestRoutes } from "./invitation.guests.js";
import { registerInvitationPreview } from "./invitation.preview.js";
import { registerInvitationSend } from "./invitation.send.js";

export function createInvitationRouter(
  sendEmail: EmailSender = sendWithResend,
) {
  const router = Router();
  router.use(createSessionMiddleware(), requireUser);
  router.use(async (req, res, next) => {
    const wedding = await Wedding.findOne({
      "members.userId": req.session.userId,
    });
    if (!wedding)
      throw httpError(
        409,
        "WEDDING_REQUIRED",
        "Create your wedding before adding guests.",
      );
    if (
      !wedding.members.some(
        (member) =>
          member.userId.toString() === req.session.userId &&
          (member.role === "Admin" || member.role === "Organizer"),
      )
    )
      throw httpError(
        403,
        "FORBIDDEN",
        "Only this wedding’s organizers can manage guests and invitations.",
      );
    res.locals.wedding = wedding;
    next();
  });

  router.param("id", (_req, _res, next, id) => {
    if (!mongoose.isObjectIdOrHexString(id))
      throw httpError(404, "GUEST_NOT_FOUND", "This guest could not be found.");
    next();
  });

  // Initialize legacy guest links once; no invitation content or version is changed.
  router.use("/:id", async (req, res, next) => {
    const nonce = randomBytes(16).toString("hex");
    const guestId = String(req.params.id);
    await Guest.updateOne(
      {
        _id: guestId,
        wedding: res.locals.wedding._id,
        accessNonce: { $exists: false },
      },
      {
        $set: {
          accessNonce: nonce,
          accessHash: tokenHash(accessToken("guest", guestId, nonce)),
        },
      },
    );
    next();
  });
  registerGuestRoutes(router);
  registerInvitationPreview(router);
  registerInvitationSend(router, sendEmail);
  return router;
}
