import { Router } from "express";
import mongoose from "mongoose";
import { requireUser } from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Provider } from "./provider.models.js";
import { providerInput } from "./provider.inputs.js";
import { providerData, ratingStages } from "./provider.data.js";
import type { Listing } from "./provider.data.js";

export function registerProviderProfile(router: Router) {
  router.get("/providers/me", requireUser, async (req, res) => {
    const [profile] = await Provider.aggregate<Listing>([
      { $match: { ownerId: new mongoose.Types.ObjectId(req.session.userId!) } },
      ...ratingStages,
    ]);
    res.json({
      data: {
        profile: profile
          ? {
              ...providerData(profile),
              hidden: profile.hidden,
              moderationReason: profile.moderationReason,
            }
          : null,
        canModerate: (process.env.PLATFORM_MODERATOR_USER_IDS || "")
          .split(",")
          .includes(req.session.userId!),
      },
    });
  });
  router.put("/providers/me", requireUser, checkCsrf, async (req, res) => {
    const { version, latitude, longitude, ...values } = providerInput.parse(
      req.body,
    );
    const stored = {
      ...values,
      location: { type: "Point" as const, coordinates: [longitude, latitude] },
    };
    const existing = await Provider.findOne({ ownerId: req.session.userId });
    let profile;
    if (existing) {
      profile = await Provider.findOneAndUpdate(
        { _id: existing._id, ownerId: req.session.userId, __v: version },
        { $set: stored, $inc: { __v: 1 } },
        { returnDocument: "after", runValidators: true },
      );
    } else if (version === 0) {
      try {
        profile = await Provider.create({
          ...stored,
          ownerId: req.session.userId,
        });
      } catch (error) {
        if (!(
          error instanceof mongoose.mongo.MongoServerError &&
          error.code === 11000
        ))
          throw error;
      }
    }
    if (!profile)
      throw httpError(
        409,
        "PROVIDER_CONFLICT",
        "Your profile changed. Reload before saving.",
      );
    res.json({
      data: {
        profile: {
          ...providerData(profile),
          hidden: profile.hidden,
          moderationReason: profile.moderationReason,
        },
      },
    });
  });
}
