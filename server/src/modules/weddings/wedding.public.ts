import { Router } from "express";
import { Wedding } from "./wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";
import { details, guestFunctionDetails } from "./wedding.data.js";

export function registerPublicWeddingRoutes(router: Router) {
  router.get("/public/weddings/:publicId", async (req, res) => {
    const wedding = await Wedding.findOne({ publicId: req.params.publicId });
    if (!wedding)
      throw httpError(
        404,
        "WEDDING_NOT_FOUND",
        "This wedding website could not be found.",
      );
    res.json({ data: details(wedding) });
  });

  router.get("/public/weddings/:publicId/functions", async (req, res) => {
    const wedding = await Wedding.findOne({ publicId: req.params.publicId });
    if (!wedding)
      throw httpError(404, "WEDDING_NOT_FOUND", "Wedding website not found.");
    const functions = (wedding.planning?.functions || [])
      .filter((item) => item.guestVisible)
      .map(guestFunctionDetails)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    res.json({ data: functions });
  });
}
