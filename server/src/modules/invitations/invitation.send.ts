import type { WeddingDocument } from "../weddings/wedding.models.js";
import { lockOrganizerAccess } from "../../middleware/wedding-access.js";
import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Guest } from "./invitation.model.js";
import { renderInvitation } from "./invitation.email.js";
import type { EmailSender, SendResult } from "./invitation.email.js";
import { versionInput, emailInput } from "./invitation.inputs.js";
import { guestDetails, leaseMs, retryWindowMs } from "./invitation.data.js";

export function registerInvitationSend(router: Router, sendEmail: EmailSender) {
  const sendLimit = rateLimit({
    windowMs: 60000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req) => req.session.userId!,
    message: {
      error: {
        code: "EMAIL_RATE_LIMITED",
        message: "Please wait a minute before sending more invitations.",
      },
    },
  });
  router.post(
    ["/:id/send", "/:id/retry"],
    checkCsrf,
    sendLimit,
    async (req, res) => {
      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM)
        throw httpError(
          503,
          "EMAIL_UNAVAILABLE",
          "Email sending is not configured. Add RESEND_API_KEY and RESEND_FROM to server/.env and restart the server.",
        );
      const wedding = res.locals.wedding as WeddingDocument;
      const retry = req.path.endsWith("/retry") || req.path.endsWith("/retry/");
      const draft = retry ? null : emailInput.parse(req.body);
      const version = draft
        ? draft.version
        : versionInput.parse(req.body).version;
      const guest = await Guest.findOne({
        _id: req.params.id,
        wedding: wedding._id,
      }).select("+accessNonce");
      if (!guest)
        throw httpError(
          404,
          "GUEST_NOT_FOUND",
          "This guest could not be found.",
        );
      if (guest.accessRevoked)
        throw httpError(
          409,
          "INVITATION_WITHDRAWN",
          "Re-enable this family's personal invitation link before sending or retrying.",
        );
      if (guest.__v !== version)
        throw httpError(
          409,
          "INVITATION_CONFLICT",
          "This guest or invitation changed. Reload it before continuing.",
        );
      const now = new Date();
      let invitation = guest.toObject().invitation;
      if (!draft) {
        if (!invitation || !guestDetails(guest).canRetry)
          throw httpError(
            409,
            "RETRY_UNAVAILABLE",
            "This invitation cannot be retried. Reload its status and check Resend if acceptance is unconfirmed.",
          );
        // A crashed process can leave a sending lease behind: treat it as uncertain.
        invitation.uncertain =
          invitation.uncertain ||
          invitation.status === "sending" ||
          invitation.status === "unconfirmed";
        if (Date.now() - invitation.firstAttemptAt.getTime() >= retryWindowMs) {
          if (invitation.uncertain)
            throw httpError(
              409,
              "RETRY_EXPIRED",
              "Check Resend: the safe retry window has expired.",
            );
          invitation.key = "wedding-invite/" + randomUUID();
          invitation.firstAttemptAt = now;
        }
        invitation.status = "sending";
        invitation.lastAttemptAt = now;
        invitation.leaseUntil = new Date(now.getTime() + leaseMs);
        invitation.leaseId = randomUUID();
        invitation.error = "";
      } else {
        if (wedding.__v !== draft.weddingVersion)
          throw httpError(
            409,
            "INVITATION_CONFLICT",
            "This guest or invitation changed. Reload it before continuing.",
          );
        if (invitation)
          throw httpError(
            409,
            "ALREADY_ATTEMPTED",
            "This invitation already has a send attempt. Reload its result; use Retry where available.",
          );
        invitation = {
          key: "wedding-invite/" + randomUUID(),
          leaseId: randomUUID(),
          from: process.env.RESEND_FROM,
          to: guest.email,
          subject: draft.subject,
          message: draft.message,
          ...(await renderInvitation(
            wedding,
            guest,
            draft.subject,
            draft.message,
          )),
          status: "sending",
          firstAttemptAt: now,
          lastAttemptAt: now,
          leaseUntil: new Date(now.getTime() + leaseMs),
          uncertain: false,
          providerId: "",
          error: "",
          submittedAt: null,
        };
      }
      // The version condition atomically claims this guest across organizers and servers.
      await mongoose.connection.transaction(async (session) => {
        await lockOrganizerAccess(wedding, req.session.userId!, session);
        const saved = await Guest.findOneAndUpdate(
          { _id: guest._id, wedding: wedding._id, __v: version },
          { $set: { invitation }, $inc: { __v: 1 } },
          { session, returnDocument: "after", runValidators: true },
        );
        if (!saved)
          throw httpError(
            409,
            "INVITATION_CONFLICT",
            "This guest or invitation changed. Reload it before continuing.",
          );
        return saved;
      });
      let result: SendResult;
      try {
        result = await sendEmail(
          {
            from: invitation.from,
            to: invitation.to,
            subject: invitation.subject,
            html: invitation.html,
            text: invitation.text,
          },
          invitation.key,
        );
      } catch {
        result = {
          status: "unconfirmed",
          error:
            "The provider result is unknown. Check Resend before retrying.",
        };
      }
      const uncertain = result.status === "unconfirmed" || invitation.uncertain;
      const status =
        result.status === "failed" && uncertain ? "unconfirmed" : result.status;
      const finished = await Guest.findOneAndUpdate(
        {
          _id: guest._id,
          wedding: wedding._id,
          "invitation.leaseId": invitation.leaseId,
        },
        {
          $set: {
            "invitation.status": status,
            "invitation.uncertain": uncertain,
            "invitation.leaseUntil": new Date(),
            "invitation.providerId":
              result.status === "submitted" ? result.providerId : "",
            "invitation.submittedAt":
              result.status === "submitted" ? new Date() : null,
            "invitation.error":
              result.status === "submitted" ? "" : result.error,
          },
          $inc: { __v: 1 },
        },
        { returnDocument: "after", runValidators: true },
      );
      if (!finished)
        throw httpError(
          409,
          "INVITATION_CONFLICT",
          "This guest or invitation changed. Reload it before continuing.",
        );
      res.json({ data: guestDetails(finished) });
    },
  );
}
