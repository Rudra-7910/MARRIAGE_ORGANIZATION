import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding, roleFor } from "./wedding.models.js";
import { allowedRoles, tokenInput } from "./team.rules.js";

export function registerAcceptInvite(router: Router) {
  router.post("/team-invites/accept", checkCsrf, async (req, res) => {
    const { token } = tokenInput.parse(req.body);
    const hash = createHash("sha256").update(token).digest("hex");
    const userId = req.session.userId!;
    const wedding = await Wedding.findOne({ "teamInvites.tokenHash": hash });
    const invite = wedding?.teamInvites.find((item) => item.tokenHash === hash);
    if (!wedding || !invite)
      throw httpError(
        410,
        "INVITE_UNAVAILABLE",
        "This invitation is expired, revoked, or already used. Ask for a new link.",
      );
    const existingRole = roleFor(wedding, userId);
    if (
      invite.acceptedBy?.toString() === userId &&
      existingRole === invite.role
    ) {
      res.json({ data: { role: existingRole } });
      return;
    }
    if (
      invite.acceptedBy ||
      invite.revokedAt ||
      invite.expiresAt <= new Date() ||
      !allowedRoles(wedding, invite.invitedBy.toString()).includes(invite.role)
    )
      throw httpError(
        410,
        "INVITE_UNAVAILABLE",
        "This invitation is expired, revoked, or already used. Ask for a new link.",
      );
    if (await Wedding.exists({ "members.userId": userId }))
      throw httpError(
        409,
        "WEDDING_EXISTS",
        "You already belong to a wedding. This link cannot replace your current role.",
      );
    let updated;
    try {
      // Token consumption + membership grant happen in the SAME atomic write.
      // The unique members.userId index also prevents joining two weddings at once.
      updated = await Wedding.findOneAndUpdate(
        {
          _id: wedding._id,
          __v: wedding.__v,
          "members.userId": { $ne: userId },
          teamInvites: {
            $elemMatch: {
              _id: invite._id,
              tokenHash: hash,
              acceptedBy: null,
              revokedAt: null,
              expiresAt: { $gt: new Date() },
            },
          },
        },
        {
          $push: {
            members: { userId, role: invite.role, invitedBy: invite.invitedBy },
          },
          $set: {
            "teamInvites.$.acceptedBy": userId,
            "teamInvites.$.acceptedAt": new Date(),
          },
          $inc: { __v: 1 },
        },
        { returnDocument: "after", runValidators: true },
      );
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      )
        throw httpError(
          409,
          "WEDDING_EXISTS",
          "You already belong to a wedding.",
        );
      throw error;
    }
    if (!updated) {
      const latest = await Wedding.findById(wedding._id);
      const accepted = latest?.teamInvites.find(
        (item) => item.tokenHash === hash,
      );
      if (
        latest &&
        accepted?.acceptedBy?.toString() === userId &&
        roleFor(latest, userId) === invite.role
      ) {
        res.json({ data: { role: invite.role } });
        return;
      }
      throw httpError(
        409,
        "TEAM_CONFLICT",
        "Team access changed. Refresh and try again.",
      );
    }
    res.json({ data: { role: invite.role } });
  });
}
