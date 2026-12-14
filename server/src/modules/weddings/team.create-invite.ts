import { createHash, randomBytes } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding, weddingRoles } from "./wedding.models.js";
import { allowedRoles } from "./team.rules.js";

export function registerCreateInvite(router: Router) {
  const createLimit = rateLimit({
    windowMs: 3600000,
    limit: 50,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  router.post(
    "/weddings/current/team-invites",
    checkCsrf,
    createLimit,
    async (req, res) => {
      const { role } = z
        .object({ role: z.enum(weddingRoles) })
        .strict()
        .parse(req.body);
      const userId = req.session.userId!;
      const wedding = await Wedding.findOne({ "members.userId": userId });
      if (!wedding)
        throw httpError(
          409,
          "WEDDING_REQUIRED",
          "You do not belong to a wedding yet.",
        );
      if (!allowedRoles(wedding, userId).includes(role))
        throw httpError(
          403,
          "FORBIDDEN",
          "You cannot invite someone with that role.",
        );
      if (wedding.teamInvites.length >= 500)
        throw httpError(
          409,
          "INVITE_LIMIT",
          "This wedding has reached its team invitation limit.",
        );

      //generate a token , i routing ,
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const updated = await Wedding.findOneAndUpdate(
        { _id: wedding._id, __v: wedding.__v },
        {
          $push: {
            teamInvites: {
              tokenHash: createHash("sha256").update(token).digest("hex"),
              role,
              invitedBy: userId,
              expiresAt,
            },
          },
          $inc: { __v: 1 },
        },
        { returnDocument: "after", runValidators: true },
      );
      if (!updated)
        throw httpError(
          409,
          "TEAM_CONFLICT",
          "Team access changed. Refresh and try again.",
        );

      //generation done of token ,

      const invitation = updated.teamInvites[updated.teamInvites.length - 1]!;
      // Only returned at creation. The database keeps the hash, not a reusable link.
      res.status(201).json({
        data: {
          id: invitation._id.toString(),
          role,
          expiresAt,
          url: process.env.APP_ORIGIN! + "/team-invites#" + token,
        },
      });
    },
  );
}
