import { Router } from "express";
import mongoose from "mongoose";
import { httpError } from "../../middleware/error-handler.js";
import { Wedding, canOrganize, roleFor } from "../weddings/wedding.models.js";
import { Provider, Review } from "./provider.models.js";
import { id } from "./provider.inputs.js";
import { providerData, ratingStages } from "./provider.data.js";
import type { Listing } from "./provider.data.js";

export function registerProviderDetails(router: Router) {
  router.get("/providers/:id", async (req, res) => {
    const providerId = id.parse(req.params.id);
    const [profile] = await Provider.aggregate<Listing>([
      {
        $match: {
          _id: new mongoose.Types.ObjectId(providerId),
          published: true,
          hidden: false,
        },
      },
      ...ratingStages,
    ]);
    if (!profile)
      throw httpError(
        404,
        "NOT_FOUND",
        "This service profile is not available.",
      );
    const userId = req.session.userId;
    const wedding = userId
      ? await Wedding.findOne({ "members.userId": userId })
      : null;
    const eligible =
      wedding &&
      canOrganize(roleFor(wedding, userId!)) &&
      profile.ownerId.toString() !== userId
        ? (wedding.planning?.departments || [])
            .filter(
              (department) =>
                department.providerId?.toString() === providerId &&
                department.status === "Done",
            )
            .map((department) => ({
              departmentId: department._id.toString(),
              departmentName: department.name,
              weddingId: wedding.id,
            }))
        : [];
    const [reviews, existingReviews] = await Promise.all([
      Review.find({ provider: providerId, hidden: false })
        .sort({ createdAt: -1 })
        .limit(100),
      wedding
        ? Review.find({ provider: providerId, wedding: wedding._id }).select(
            "department",
          )
        : [],
    ]);
    const canReview = eligible.filter(
      (item) =>
        !existingReviews.some(
          (review) => review.department.toString() === item.departmentId,
        ),
    );
    res.json({
      data: {
        provider: providerData(profile),
        canReview,
        canModerate: Boolean(
          userId &&
          (process.env.PLATFORM_MODERATOR_USER_IDS || "")
            .split(",")
            .includes(userId),
        ),
        reviews: reviews.map((review) => ({
          id: review.id,
          rating: review.rating,
          text: review.text,
          createdAt: review.createdAt.toISOString(),
          version: review.__v,
          canEdit: Boolean(
            userId &&
            review.author.toString() === userId &&
            eligible.some(
              (item) => item.departmentId === review.department.toString(),
            ),
          ),
        })),
      },
    });
  });
}
