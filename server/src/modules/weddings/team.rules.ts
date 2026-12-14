import type { WeddingDocument } from "./wedding.models.js";
import mongoose from "mongoose";
import { z } from "zod";
import { canOrganize, roleFor, weddingRoles } from "./wedding.models.js";

export const tokenInput = z
  .object({ token: z.hex().length(64).lowercase() })
  .strict();
export const objectId = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Enter a valid ID.");

export function allowedRoles(wedding: WeddingDocument, userId: string) {
  if (wedding.createdBy.toString() === userId) return [...weddingRoles];
  if (canOrganize(roleFor(wedding, userId))) return ["Manager", "Worker"];
  if (roleFor(wedding, userId) === "Manager") return ["Worker"];
  return [];
}
export function canRemove(
  wedding: WeddingDocument,
  actorId: string,
  memberId: string,
) {
  if (memberId === actorId || memberId === wedding.createdBy.toString())
    return false;
  const member = wedding.members.find(
    (item) => item.userId.toString() === memberId,
  );
  if (!member) return false;
  if (canOrganize(member.role)) return wedding.createdBy.toString() === actorId;
  if (canOrganize(roleFor(wedding, actorId))) return true;
  return (
    roleFor(wedding, actorId) === "Manager" &&
    member.role === "Worker" &&
    member.invitedBy?.toString() === actorId
  );
}
export function canRevoke(
  wedding: WeddingDocument,
  userId: string,
  role: string,
  inviter: string,
) {
  return (
    allowedRoles(wedding, userId).includes(role) &&
    (canOrganize(roleFor(wedding, userId)) || inviter === userId)
  );
}
