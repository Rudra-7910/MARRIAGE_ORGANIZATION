import { Router } from "express";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding } from "./wedding.models.js";
import { canRemove, canRevoke, objectId } from "./team.rules.js";

export function registerRemoveAccess(router: Router) {
  router.delete(
    "/weddings/current/team-invites/:id",
    checkCsrf,
    async (req, res) => {
      const id = objectId.parse(req.params.id);
      const userId = req.session.userId!;
      const wedding = await Wedding.findOne({ "members.userId": userId });
      if (!wedding)
        throw httpError(
          409,
          "WEDDING_REQUIRED",
          "You do not belong to a wedding yet.",
        );
      const invite = wedding.teamInvites.id(id);
      if (!invite)
        throw httpError(
          404,
          "NOT_FOUND",
          "Invitation not found in your wedding.",
        );
      if (!canRevoke(wedding, userId, invite.role, invite.invitedBy.toString()))
        throw httpError(403, "FORBIDDEN", "You cannot revoke that invitation.");
      if (invite.acceptedBy)
        throw httpError(
          409,
          "INVITE_ACCEPTED",
          "This invitation was accepted. Remove the member to revoke their access.",
        );
      const updated = await Wedding.updateOne(
        { _id: wedding._id, __v: wedding.__v, "teamInvites._id": invite._id },
        { $set: { "teamInvites.$.revokedAt": new Date() }, $inc: { __v: 1 } },
      );
      if (!updated.matchedCount)
        throw httpError(
          409,
          "TEAM_CONFLICT",
          "Team access changed. Refresh and try again.",
        );
      res.json({ data: null });
    },
  );

  router.delete(
    "/weddings/current/members/:id",
    checkCsrf,
    async (req, res) => {
      const id = objectId.parse(req.params.id);
      const userId = req.session.userId!;
      const wedding = await Wedding.findOne({ "members.userId": userId });
      if (!wedding)
        throw httpError(
          409,
          "WEDDING_REQUIRED",
          "You do not belong to a wedding yet.",
        );
      if (!wedding.members.some((item) => item.userId.toString() === id))
        throw httpError(404, "NOT_FOUND", "Member not found in your wedding.");
      if (!canRemove(wedding, userId, id))
        throw httpError(
          403,
          "FORBIDDEN",
          "You cannot remove that member. The wedding creator’s access is protected.",
        );
      const updated = await Wedding.updateOne(
        {
          _id: wedding._id,
          __v: wedding.__v,
          "planning.version":
            wedding.planning?.version === 0
              ? { $in: [0, null] }
              : wedding.planning?.version,
        },
        {
          $pull: { members: { userId: id } },
          $set: {
            "teamInvites.$[invite].revokedAt": new Date(),
            "planning.departments": (
              wedding.toObject().planning?.departments || []
            ).map((department) => ({
              ...department,
              memberIds: department.memberIds.filter(
                (member) => member.toString() !== id,
              ),
            })),
          },
          $inc: { __v: 1, "planning.version": 1 },
        },
        {
          arrayFilters: [
            {
              "invite.invitedBy": { $eq: id },
              "invite.acceptedBy": null,
              "invite.revokedAt": null,
            },
          ],
        },
      );
      if (!updated.matchedCount)
        throw httpError(
          409,
          "TEAM_CONFLICT",
          "Team access changed. Refresh and try again.",
        );
      res.json({ data: null });
    },
  );
}
