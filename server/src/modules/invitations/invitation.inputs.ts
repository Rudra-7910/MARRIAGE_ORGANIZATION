import { z } from "zod";

export const guestInput = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
    side: z.enum(["Bride", "Groom", "Both"]),
  })
  .strict();

export const versionInput = z
  .object({ version: z.number().int().min(0) })
  .strict();

export const emailInput = versionInput
  .extend({
    weddingVersion: z.number().int().min(0),
    subject: z
      .string()
      .trim()
      .min(3)
      .max(240)
      .refine(
        (value) => !value.includes("\r") && !value.includes("\n"),
        "Subject must be a single line.",
      ),
    message: z.string().trim().min(1).max(3000),
  })
  .strict();
