import { Router } from "express";
import { createSessionMiddleware } from "../auth/auth.session.js";
import type { UserDocument } from "../auth/user.model.js";
import { requireUser } from "../../middleware/wedding-access.js";
import { Wedding } from "../weddings/wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";
import { planningData } from "./planning.data.js";
import { registerPlanningChanges } from "./planning.change.js";

export function createPlanningRouter() {
  const router = Router();
  router.use(createSessionMiddleware(), requireUser);
  router.use(async (_req, res, next) => {
    const user = res.locals.user as UserDocument;
    const wedding = await Wedding.findOne({ "members.userId": user.id });
    if (!wedding)
      throw httpError(
        409,
        "WEDDING_REQUIRED",
        "Create or join a wedding first.",
      );
    res.locals.wedding = wedding;
    res.locals.actor = user.name;
    next();
  });
  router.get("/", (req, res) => {
    res.json({ data: planningData(res.locals.wedding, req.session.userId!) });
  });
  registerPlanningChanges(router);
  return router;
}
