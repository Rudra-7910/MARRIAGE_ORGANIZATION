import { Router } from "express";
import { z } from "zod";
import { requireUser } from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Provider, Review } from "./provider.models.js";
import { id } from "./provider.inputs.js";
import { providerData } from "./provider.data.js";

export function registerProviderModeration(router: Router) {
  router.use("/moderation", requireUser, (req, _res, next) => {
    if (
      !(process.env.PLATFORM_MODERATOR_USER_IDS || "")
        .split(",")
        .includes(req.session.userId!)
    )
      throw httpError(
        403,
        "FORBIDDEN",
        "Platform moderator access is required.",
      );
    next();
  });
  router.get("/moderation", async (_req, res) => {
    const [profiles, reviews] = await Promise.all([
      Provider.find().sort({ updatedAt: -1 }).limit(100),
      Review.find().sort({ updatedAt: -1 }).limit(100),
    ]);
    res.json({
      data: {
        providers: profiles.map((profile) => ({
          ...providerData(profile),
          hidden: profile.hidden,
          moderationReason: profile.moderationReason,
        })),
        reviews: reviews.map((review) => ({
          id: review.id,
          rating: review.rating,
          text: review.text,
          createdAt: review.createdAt,
          version: review.__v,
          hidden: review.hidden,
          moderationReason: review.moderationReason,
        })),
      },
    });
  });
  router.patch("/moderation/:type/:id", checkCsrf, async (req, res) => {
    const type = z.enum(["providers", "reviews"]).parse(req.params.type);
    const values = z
      .object({ hidden: z.boolean(), reason: z.string().trim().max(500) })
      .strict()
      .refine(
        (value) => !value.hidden || value.reason.length >= 3,
        "Give a reason for hiding content.",
      )
      .parse(req.body);
    const filter = { _id: id.parse(req.params.id) };
    const update = {
      $set: {
        hidden: values.hidden,
        moderationReason: values.reason,
        moderatedBy: req.session.userId,
        moderatedAt: new Date(),
      },
      $inc: { __v: 1 },
    };
    const result =
      type === "providers"
        ? await Provider.updateOne(filter, update)
        : await Review.updateOne(filter, update);
    if (!result.matchedCount)
      throw httpError(404, "NOT_FOUND", "Content not found.");
    res.json({ data: null });
  });
}
