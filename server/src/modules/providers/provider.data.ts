import mongoose from "mongoose";
import type { ProviderFields } from "./provider.models.js";

export type Listing = ProviderFields & {
  _id: mongoose.Types.ObjectId;
  __v?: number;
  averageRating?: number;
  reviewCount?: number;
  distanceKm?: number;
};
export function providerData(profile: Listing) {
  return {
    id: profile._id.toString(),
    ownerId: profile.ownerId.toString(),
    name: profile.name,
    category: profile.category,
    googlePlaceId: profile.googlePlaceId,
    description: profile.description,
    phone: profile.phone,
    address: profile.address,
    city: profile.city,
    latitude: profile.location!.coordinates[1],
    longitude: profile.location!.coordinates[0],
    serviceRadiusKm: profile.serviceRadiusKm,
    availability: profile.availability,
    portfolioUrls: profile.portfolioUrls,
    published: profile.published,
    version: profile.__v || 0,
    averageRating: profile.averageRating || 0,
    reviewCount: profile.reviewCount || 0,
    createdAt: profile.createdAt.toISOString(),
    distanceKm: profile.distanceKm,
  };
}
export const ratingStages: mongoose.PipelineStage[] = [
  {
    $lookup: {
      from: "reviews",
      let: { providerId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [
                { $eq: ["$provider", "$$providerId"] },
                { $eq: ["$hidden", false] },
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            averageRating: { $avg: "$rating" },
            reviewCount: { $sum: 1 },
          },
        },
      ],
      as: "rating",
    },
  },
  {
    $addFields: {
      averageRating: { $ifNull: [{ $first: "$rating.averageRating" }, 0] },
      reviewCount: { $ifNull: [{ $first: "$rating.reviewCount" }, 0] },
    },
  },
  { $unset: "rating" },
];
