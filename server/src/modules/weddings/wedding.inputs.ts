import { z } from "zod";
import { isPossiblePhoneNumber } from "libphonenumber-js";

export const familyInput = z
  .object({
    name: z.string().trim().min(2).max(100),
    side: z.enum(["Bride", "Groom", "Both"]),
  })
  .strict();

export const weddingInput = z
  .object({
    brideName: z.string().trim().min(1).max(80),
    groomName: z.string().trim().min(1).max(80),
    date: z.iso.date(),
    startTime: z.iso.time({
      precision: -1,
      error: "Enter a valid ceremony time.",
    }),
    endTime: z.union([z.literal(""), z.iso.time({ precision: -1 })]),
    venue: z.string().trim().min(2).max(160),
    address: z.string().trim().min(5).max(500),
    city: z.string().trim().min(2).max(100),
    googlePlaceId: z.string().trim().max(300).default(""),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
    contactRole: z.string().trim().min(2).max(100),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine(
        (value) => isPossiblePhoneNumber(value, "IN"),
        "Enter a valid contact phone number.",
      ),
    welcome: z.string().trim().max(1000),
    youtube: z
      .string()
      .trim()
      .max(300)
      .pipe(
        z.union([
          z.literal(""),
          z.url({
            protocol: /^https$/,
            // This is our YouTube-only business rule, not a handwritten URL parser.
            hostname: /^(?:(?:www\.|m\.)?youtube\.com|youtu\.be)$/,
            error: "Use an HTTPS YouTube link.",
          }),
        ]),
      ),
  })
  .strict()
  .refine((value) => (value.latitude === null) === (value.longitude === null), {
    message: "Add both latitude and longitude, or leave both empty.",
    path: ["longitude"],
  });
