import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import { accessToken } from "../site/access-token.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Guest } from "./invitation.model.js";
import { invitationDefaults, renderInvitation } from "./invitation.email.js";
import { emailInput } from "./invitation.inputs.js";
import { guestDetails } from "./invitation.data.js";

export function registerInvitationPreview(router: Router) {
  router.get("/:id/invitation", async (req, res) => {
    const wedding = res.locals.wedding as WeddingDocument;
    const guest = await Guest.findOne({
      _id: req.params.id,
      wedding: wedding._id,
    }).select("+accessNonce");
    if (!guest)
      throw httpError(404, "GUEST_NOT_FOUND", "This guest could not be found.");
    const draft = guest.invitation || invitationDefaults(wedding);
    const rendered =
      guest.invitation ||
      (await renderInvitation(wedding, guest, draft.subject, draft.message));
    res.json({
      data: {
        guest: guestDetails(guest),
        access: {
          version: guest.__v,
          functionIds: guest.invitedFunctionIds.map(String),
          revoked: guest.accessRevoked,
          url: guest.accessRevoked
            ? null
            : process.env.APP_ORIGIN! +
              "/w/" +
              wedding.publicId +
              "#invite=" +
              accessToken("guest", guest.id, guest.accessNonce!),
        },
        subject: draft.subject,
        message: draft.message,
        html: rendered.html,
        weddingVersion: wedding.__v,
        emailConfigured: Boolean(
          process.env.RESEND_API_KEY && process.env.RESEND_FROM,
        ),
      },
    });
  });
  router.post("/:id/preview", checkCsrf, async (req, res) => {
    const wedding = res.locals.wedding as WeddingDocument;
    const values = emailInput.parse(req.body);
    const guest = await Guest.findOne({
      _id: req.params.id,
      wedding: wedding._id,
    }).select("+accessNonce");
    if (!guest)
      throw httpError(404, "GUEST_NOT_FOUND", "This guest could not be found.");
    if (guest.__v !== values.version || wedding.__v !== values.weddingVersion)
      throw httpError(
        409,
        "INVITATION_CONFLICT",
        "This guest or invitation changed. Reload it before continuing.",
      );
    if (guest.invitation)
      throw httpError(
        409,
        "INVITATION_LOCKED",
        "An existing attempt uses its saved email preview.",
      );
    res.json({
      data: await renderInvitation(
        wedding,
        guest,
        values.subject,
        values.message,
      ),
    });
  });
}
