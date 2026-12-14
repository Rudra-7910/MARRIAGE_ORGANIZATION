import { createHash } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { httpError } from "../../middleware/error-handler.js";
import { createSessionMiddleware } from "../auth/auth.session.js";
import { User } from "../auth/user.model.js";
import { requireUser } from "../../middleware/wedding-access.js";
import {
  Wedding,
  canOrganize,
  roleFor
} from "./wedding.models.js";
import { allowedRoles, canRemove, canRevoke, tokenInput } from "./team.rules.js";
import { registerCreateInvite } from "./team.create-invite.js";
import { registerAcceptInvite } from "./team.accept-invite.js";
import { registerRemoveAccess } from "./team.remove-access.js";

export function createTeamRouter() {
  const router = Router();
  const previewLimit = rateLimit({
    windowMs: 60000,
    limit: 40,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  // Read-only preview. The secret travels in the body, never in an API URL/log.
  router.post("/team-invites/preview", previewLimit, async (req, res) => {
    const { token } = tokenInput.parse(req.body);
    const hash = createHash("sha256").update(token).digest("hex");
    const wedding = await Wedding.findOne({ "teamInvites.tokenHash": hash });
    const invite = wedding?.teamInvites.find((item) => item.tokenHash === hash);
    if (!wedding || !invite)
      throw httpError(
        410,
        "INVITE_UNAVAILABLE",
        "This invitation is expired, revoked, or already used. Ask for a new link.",
      );
    const active =
      !invite.revokedAt &&
      !invite.acceptedBy &&
      invite.expiresAt > new Date() &&
      allowedRoles(wedding, invite.invitedBy.toString()).includes(invite.role);
    if (!active)
      throw httpError(
        410,
        "INVITE_UNAVAILABLE",
        "This invitation is expired, revoked, or already used. Ask for a new link.",
      );
    res.json({
      data: {
        brideName: wedding.brideName,
        groomName: wedding.groomName,
        date: wedding.date,
        role: invite.role,
        expiresAt: invite.expiresAt,
      },
    });
  });

  const privatePaths = [
    "/team-invites/accept",
    "/weddings/current/team",
    "/weddings/current/team-invites",
    "/weddings/current/members",
  ];
  router.use(privatePaths, createSessionMiddleware(), requireUser);

  router.get("/weddings/current/team", async (req, res) => {
    const userId = req.session.userId!;
    const wedding = await Wedding.findOne({ "members.userId": userId });
    if (!wedding)
      throw httpError(
        409,
        "WEDDING_REQUIRED",
        "You do not belong to a wedding yet.",
      );
    const people = await User.find({
      _id: { $in: wedding.members.map((member) => member.userId) },
    })
      .select("name email")
      .lean();
    const peopleById = new Map(
      people.map((person) => [person._id.toString(), person]),
    );
    const privileged = canOrganize(roleFor(wedding, userId));
    res.json({
      data: {
        allowedRoles: allowedRoles(wedding, userId),
        members: wedding.members.map((member) => {
          const id = member.userId.toString();
          const person = peopleById.get(id);
          return {
            id,
            name: person?.name || "Wedding member",
            role: roleFor(wedding, id),
            email: privileged || id === userId ? person?.email : undefined,
            isCreator: id === wedding.createdBy.toString(),
            isYou: id === userId,
            canRemove: canRemove(wedding, userId, id),
          };
        }),
        invites: wedding.teamInvites
          .filter(
            (invite) =>
              !invite.acceptedBy &&
              (privileged || invite.invitedBy.toString() === userId),
          )
          .map((invite) => {
            let status = "pending";
            if (invite.revokedAt) status = "revoked";
            else if (invite.expiresAt <= new Date()) status = "expired";
            return {
              id: invite._id.toString(),
              role: invite.role,
              expiresAt: invite.expiresAt,
              status,
              canRevoke:
                !invite.revokedAt &&
                invite.expiresAt > new Date() &&
                canRevoke(
                  wedding,
                  userId,
                  invite.role,
                  invite.invitedBy.toString(),
                ),
            };
          }),
      },
    });
  });
  registerCreateInvite(router);
  registerAcceptInvite(router);
  registerRemoveAccess(router);
  return router;
}
