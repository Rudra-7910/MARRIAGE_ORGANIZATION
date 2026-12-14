import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { Wedding } from "../weddings/wedding.models.js";
import { Guest } from "../invitations/invitation.model.js";
import { httpError } from "../../middleware/error-handler.js";
import { accessToken, tokenHash } from "./access-token.js";
import { announcements, invitedFunctions } from "./site.data.js";

export function registerPublicSiteRoutes(router: Router) {
  const publicLimit = rateLimit({
    windowMs: 60000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  router.get(
    "/public/weddings/:publicId/announcements",
    publicLimit,
    async (req, res) => {
      const wedding = await Wedding.findOne({
        publicId: req.params.publicId,
      }).select("+site");
      if (!wedding)
        throw httpError(404, "NOT_FOUND", "Wedding website not found.");
      res.json({ data: announcements(wedding, []) });
    },
  );
  router.post(
    "/public/weddings/:publicId/invitation",
    publicLimit,
    async (req, res) => {
      const { token } = z
        .object({ token: z.hex().length(64) })
        .strict()
        .parse(req.body);
      const wedding = await Wedding.findOne({
        publicId: req.params.publicId,
      }).select("+site");
      const guest =
        wedding &&
        (await Guest.findOne({
          wedding: wedding._id,
          accessHash: tokenHash(token),
          accessRevoked: false,
        }).select("+accessNonce"));
      if (
        !wedding ||
        !guest ||
        !guest.accessNonce ||
        accessToken("guest", guest.id, guest.accessNonce) !== token
      )
        throw httpError(
          404,
          "INVITATION_UNAVAILABLE",
          "This invitation link is invalid or has been withdrawn. Contact an organizer.",
        );
      const ids = guest.invitedFunctionIds.map(String);
      res.json({
        data: {
          name: guest.name,
          side: guest.side,
          functions: invitedFunctions(wedding, ids),
          announcements: announcements(wedding, ids),
        },
      });
    },
  );
}
