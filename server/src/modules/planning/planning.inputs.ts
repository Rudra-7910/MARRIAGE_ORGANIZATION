import mongoose from "mongoose";
import { z } from "zod";
import { isPossiblePhoneNumber } from "libphonenumber-js";
import { workStatuses } from "./planning.schema.js";

const id = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Invalid record ID.");
const localTime = z.iso.datetime({ local: true, precision: -1 }).length(16);
const base = z.object({ version: z.number().int().min(0) });
const functionInput = z
  .object({
    name: z.string().trim().min(2).max(100),
    startsAt: localTime,
    endsAt: localTime,
    venue: z.string().trim().min(2).max(160),
    address: z.string().trim().min(5).max(500),
    city: z.string().trim().min(2).max(100),
    guestVisible: z.boolean(),
  })
  .strict()
  .refine((value) => value.endsAt > value.startsAt, {
    message: "End time must be after start time.",
    path: ["endsAt"],
  });

const departmentInput = z
  .object({
    name: z.string().trim().min(2).max(100),
    kind: z.enum(["Family team", "Outside vendor"]),
    contactRole: z.string().trim().max(100),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine(
        (value) => !value || isPossiblePhoneNumber(value, "IN"),
        "Enter a valid phone number.",
      ),
    notes: z.string().trim().max(2000),
    deadline: z.union([z.literal(""), localTime]),
    memberIds: z.array(id).max(200),
  })
  .strict();
export const commandInput = z.discriminatedUnion("action", [
  base
    .extend({ action: z.literal("addFunction"), values: functionInput })
    .strict(),
  base
    .extend({ action: z.literal("editFunction"), id, values: functionInput })
    .strict(),
  base.extend({ action: z.literal("removeFunction"), id }).strict(),
  base
    .extend({ action: z.literal("addDepartment"), values: departmentInput })
    .strict(),
  base
    .extend({
      action: z.literal("editDepartment"),
      id,
      values: departmentInput,
    })
    .strict(),
  base.extend({ action: z.literal("removeDepartment"), id }).strict(),
  base.extend({ action: z.literal("applyTemplate") }).strict(),
  base
    .extend({
      action: z.literal("updateSettings"),
      staleAfterDays: z.number().int().min(1).max(30),
    })
    .strict(),
  base
    .extend({
      action: z.literal("updateWork"),
      id,
      status: z.enum(workStatuses),
      note: z.string().trim().max(2000),
      onBehalf: z.boolean(),
    })
    .strict(),
  base
    .extend({
      action: z.literal("addChecklistItem"),
      id,
      title: z.string().trim().min(2).max(160),
    })
    .strict(),
  base
    .extend({
      action: z.literal("updateChecklistItem"),
      id,
      itemId: id,
      status: z.enum(workStatuses),
    })
    .strict(),
  base
    .extend({ action: z.literal("removeChecklistItem"), id, itemId: id })
    .strict(),
  base
    .extend({
      action: z.literal("raiseAttention"),
      id,
      reason: z.string().trim().min(3).max(500),
    })
    .strict(),
  base.extend({ action: z.literal("resolveAttention"), id }).strict(),
]);

export type PlanningCommand = z.infer<typeof commandInput>;
