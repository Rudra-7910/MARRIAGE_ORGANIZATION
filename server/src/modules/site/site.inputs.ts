import mongoose from "mongoose";
import { z } from "zod";

export const id = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Invalid record ID.");
const announcementInput = z
  .object({
    title: z.string().trim().min(2).max(120),
    text: z.string().trim().min(3).max(1000),
    scope: z.enum(["public", "functions"]),
    functionIds: z.array(id).max(50),
    published: z.boolean(),
  })
  .strict()
  .refine(
    (value) => value.scope !== "functions" || value.functionIds.length > 0,
    "Choose at least one invited function.",
  );
export const commandInput = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("add"),
      version: z.number().int().min(0),
      values: announcementInput,
    })
    .strict(),
  z
    .object({
      action: z.literal("edit"),
      version: z.number().int().min(0),
      id,
      values: announcementInput,
    })
    .strict(),
  z
    .object({
      action: z.literal("remove"),
      version: z.number().int().min(0),
      id,
    })
    .strict(),
]);
