import { z } from "zod";

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address."));

export const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 bytes.",
  );

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password,
});
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(1024),
});
