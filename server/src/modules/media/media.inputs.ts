import mongoose from "mongoose";
import { z } from "zod";

export const maxPhotoBytes = 10 * 1024 * 1024;
export const pageInput = z.coerce.number().int().min(1).max(10000).default(1);
export const id = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Invalid photo ID.");
export const uploadInput = z.object({
  token: z.hex().length(64),
  publicId: z.uuid(),
});
