import mongoose from "mongoose";
import { z } from "zod";
import { isPossiblePhoneNumber } from "libphonenumber-js";
import { providerCategories } from "./provider.models.js";

export const id = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Invalid service ID.");
export const providerInput = z
  .object({
    version: z.number().int().min(0),
    name: z.string().trim().min(2).max(120),
    category: z.enum(providerCategories),
    description: z.string().trim().min(20).max(2000),
    phone: z
      .string()
      .trim()
      .max(20)
      .refine(
        (value) => isPossiblePhoneNumber(value, "IN"),
        "Enter a valid phone number.",
      ),
    address: z.string().trim().min(5).max(500),
    city: z.string().trim().min(2).max(100),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    googlePlaceId: z.string().trim().max(300).default(""),
    serviceRadiusKm: z.number().int().min(1).max(1000),
    availability: z.string().trim().max(1000),
    portfolioUrls: z.array(z.url({ protocol: /^https$/ }).max(1000)).max(12),
    published: z.boolean(),
  })
  .strict();
export const reviewInput = z.object({
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(10).max(1000),
});
export const pageInput = z.coerce.number().int().min(1).max(10000).default(1);
