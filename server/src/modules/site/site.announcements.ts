import { Router } from "express";
import { Wedding } from "../weddings/wedding.models.js";
import { checkCsrf, createSessionMiddleware } from "../auth/auth.session.js";
import {
  requireUser,
  requireWedding,
  requireOrganizer,
} from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { announcements } from "./site.data.js";
import { commandInput } from "./site.inputs.js";

export function registerAnnouncementRoutes(router: Router) {
  router.use(
    "/weddings/current/announcements",
    createSessionMiddleware(),
    requireUser,
    requireWedding,
    requireOrganizer,
  );
  router.get("/weddings/current/announcements", async (_req, res) => {
    const wedding = await Wedding.findById(res.locals.wedding._id).select(
      "+site",
    );
    if (!wedding) throw httpError(404, "NOT_FOUND", "Wedding not found.");
    res.json({
      data: {
        version: wedding.site?.version || 0,
        announcements: announcements(wedding, null),
      },
    });
  });
  router.patch(
    "/weddings/current/announcements",
    checkCsrf,
    async (req, res) => {
      const command = commandInput.parse(req.body);
      const wedding = await Wedding.findById(res.locals.wedding._id).select(
        "+site",
      );
      if (!wedding) throw httpError(404, "NOT_FOUND", "Wedding not found.");
      const site = wedding.site!;
      if (command.version !== site.version)
        throw httpError(
          409,
          "SITE_CONFLICT",
          "Updates changed. Reload before saving.",
        );
      if (
        "values" in command &&
        command.values.functionIds.some(
          (id) => !wedding.planning?.functions.id(id),
        )
      )
        throw httpError(
          422,
          "INVALID_INPUT",
          "Choose functions from this wedding.",
        );
      if (command.action === "add") {
        if (site.announcements.length >= 100)
          throw httpError(
            409,
            "LIMIT_REACHED",
            "Remove an old update before adding another.",
          );
        site.announcements.push(command.values);
      } else {
        const item = site.announcements.id(command.id);
        if (!item) throw httpError(404, "NOT_FOUND", "Update not found.");
        if (command.action === "remove") item.deleteOne();
        else item.set({ ...command.values, updatedAt: new Date() });
      }
      site.version++;
      const updated = await Wedding.findOneAndUpdate(
        {
          _id: wedding._id,
          __v: wedding.__v,
          members: {
            $elemMatch: {
              userId: req.session.userId,
              role: { $in: ["Admin", "Organizer"] },
            },
          },
        },
        { $set: { site: wedding.toObject().site }, $inc: { __v: 1 } },
        { returnDocument: "after", runValidators: true },
      ).select("+site");
      if (!updated)
        throw httpError(
          409,
          "SITE_CONFLICT",
          "Updates or permissions changed. Reload before saving.",
        );
      res.json({
        data: {
          version: updated.site!.version,
          announcements: announcements(updated, null),
        },
      });
    },
  );
}
