import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import {
  requireUser,
  requireWedding,
  requireOrganizer,
} from "../../middleware/wedding-access.js";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding } from "../weddings/wedding.models.js";
import { Provider } from "./provider.models.js";
import { id } from "./provider.inputs.js";

export function registerProviderWedding(router: Router) {
  router.post(
    "/providers/:id/add-to-wedding",
    requireUser,
    requireWedding,
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      z.object({}).strict().parse(req.body);
      const providerId = id.parse(req.params.id);
      const profile = await Provider.findOne({
        _id: providerId,
        published: true,
        hidden: false,
      });
      if (!profile)
        throw httpError(404, "NOT_FOUND", "This service is not available.");
      const wedding = res.locals.wedding as WeddingDocument;
      const planning = wedding.planning!;
      const linked = planning.departments.find(
        (department) => department.providerId?.toString() === providerId,
      );
      if (linked) {
        res.json({ data: { departmentId: linked._id.toString() } });
        return;
      }
      if (planning.departments.length >= 40)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "A wedding can have up to 40 departments.",
        );
      const departmentId = new mongoose.Types.ObjectId();
      planning.departments.push({
        _id: departmentId,
        providerId: profile._id,
        name: profile.name,
        kind: "Outside vendor",
        contactRole: profile.category,
        phone: profile.phone,
        notes: "Service found in the directory. Confirm arrangements directly.",
        memberIds: [],
      });
      // Department edits change planning.version independently of the wedding's __v.
      const updated = await Wedding.updateOne(
        {
          _id: wedding._id,
          __v: wedding.__v,
          "planning.version":
            wedding.planning?.version === 0
              ? { $in: [0, null] }
              : wedding.planning?.version,
          members: {
            $elemMatch: {
              userId: req.session.userId,
              role: { $in: ["Admin", "Organizer"] },
            },
          },
        },
        {
          $set: {
            "planning.departments": wedding.toObject().planning!.departments,
          },
          $inc: { __v: 1, "planning.version": 1 },
        },
      );
      if (!updated.matchedCount)
        throw httpError(
          409,
          "PLANNING_CONFLICT",
          "The plan changed. Reload before adding this service.",
        );
      res.status(201).json({ data: { departmentId: departmentId.toString() } });
    },
  );
}
