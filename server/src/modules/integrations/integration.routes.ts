import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { registerTranslationRoute } from "./integration.translation.js";
import { registerPlacesRoute } from "./integration.places.js";

export {
  interfaceLabels,
  TranslationCache,
} from "./integration.translation.js";

export function createIntegrationRouter() {
  const router = Router();
  const limit = rateLimit({
    windowMs: 60000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  registerTranslationRoute(router, limit);
  registerPlacesRoute(router, limit);
  return router;
}
