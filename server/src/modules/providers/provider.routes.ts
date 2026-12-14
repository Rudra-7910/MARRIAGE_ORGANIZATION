import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createSessionMiddleware } from "../auth/auth.session.js";
import { registerProviderSearch } from "./provider.search.js";
import { registerProviderProfile } from "./provider.profile.js";
import { registerProviderDetails } from "./provider.details.js";
import { registerProviderWedding } from "./provider.wedding.js";
import { registerProviderReviews } from "./provider.reviews.js";
import { registerProviderModeration } from "./provider.moderation.js";

export function createProviderRouter() {
  const router = Router();
  router.use(
    ["/providers", "/moderation"],
    createSessionMiddleware(),
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );
  registerProviderSearch(router);
  registerProviderProfile(router);
  registerProviderDetails(router);
  registerProviderWedding(router);
  registerProviderReviews(router);
  registerProviderModeration(router);
  return router;
}
