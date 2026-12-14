import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Family, Wedding, canOrganize, roleFor } from "./wedding.models.js";
import { requireUser } from "../../middleware/wedding-access.js";
import { createSessionMiddleware, checkCsrf } from "../auth/auth.session.js";
import { httpError } from "../../middleware/error-handler.js";
import { hasScheduleConflict } from "../planning/planning.schema.js";
import { familyInput, weddingInput } from "./wedding.inputs.js";
import { workspaceData } from "./wedding.data.js";
import { registerPublicWeddingRoutes } from "./wedding.public.js";

export function createWeddingRouter() {
  const router = Router();
  registerPublicWeddingRoutes(router);

  const privatePaths = ["/setup", "/dashboard", "/families", "/weddings"];
  router.use(privatePaths, createSessionMiddleware(), requireUser);

  router.get("/setup", async (req, res) => {
    const userId = req.session.userId!;
    const wedding = await Wedding.findOne({ "members.userId": userId });
    const family = wedding
      ? await Family.findById(wedding.family)
      : await Family.findOne({ owner: userId });
    res.json({ data: workspaceData(wedding, family, userId) });
  });

  router.get("/dashboard", async (req, res) => {
    const userId = req.session.userId!;

    const wedding = await Wedding.findOne({ "members.userId": userId });
    if (!wedding) {
      res.status(409).json({
        error: {
          code: "WEDDING_REQUIRED",
          message: "Create your wedding to open the dashboard.",
          redirectTo: "/app/setup",
        },
      });
      return;
    }

    const family = await Family.findById(wedding.family);
    res.json({ data: workspaceData(wedding, family, userId) });
  });

  router.post("/families", checkCsrf, async (req, res) => {
    const values = familyInput.parse(req.body);

    const userId = req.session.userId!;

    if (await Wedding.exists({ "members.userId": userId }))
      throw httpError(
        409,
        "WEDDING_EXISTS",
        "You already belong to a wedding.",
      );

    let family;
    try {
      family = await Family.create({ ...values, owner: userId });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      )
        throw httpError(
          409,
          "FAMILY_EXISTS",
          "Your family is already registered.",
        );
      throw error;
    }
    // A team invitation may have been accepted while the family was saved.
    const wedding = await Wedding.findOne({ "members.userId": userId });
    const currentFamily = wedding
      ? await Family.findById(wedding.family)
      : family;
    res
      .status(201)
      .json({ data: workspaceData(wedding, currentFamily, userId) });
  });

  router.post("/weddings", checkCsrf, async (req, res) => {
    const values = weddingInput.parse(req.body);
    const family = await Family.findOne({ owner: req.session.userId });
    if (!family)
      throw httpError(409, "FAMILY_REQUIRED", "Register your family first.");
    if (await Wedding.exists({ "members.userId": req.session.userId }))
      throw httpError(
        409,
        "WEDDING_EXISTS",
        "You already belong to a wedding.",
      );
    let wedding;
    try {
      wedding = await Wedding.create({
        ...values,
        family: family.id,
        createdBy: req.session.userId,
        members: [{ userId: req.session.userId, role: "Admin" }],
      });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      )
        throw httpError(
          409,
          "WEDDING_EXISTS",
          "Your wedding is already registered.",
        );
      throw error;
    }
    res
      .status(201)
      .json({ data: workspaceData(wedding, family, req.session.userId!) });
  });
  router.patch("/weddings/current", checkCsrf, async (req, res) => {
    const userId = req.session.userId!;
    const wedding = await Wedding.findOne({ "members.userId": userId });
    if (!wedding)
      throw httpError(
        409,
        "WEDDING_REQUIRED",
        "Create your wedding to open the dashboard.",
      );
    if (!canOrganize(roleFor(wedding, req.session.userId!)))
      throw httpError(
        403,
        "FORBIDDEN",
        "Only wedding organizers can edit these details.",
      );
    // safeExtend keeps the coordinate-pair validation when adding the edit version.
    const { version, ...values } = weddingInput
      .safeExtend({ version: z.number().int().min(0) })
      .parse(req.body);
    if (hasScheduleConflict(values, wedding.planning?.functions || []))
      throw httpError(
        422,
        "FUNCTION_OVERLAP",
        "The ceremony timing overlaps a saved function. Update that function first.",
      );
    const updated = await Wedding.findOneAndUpdate(
      {
        _id: wedding._id,
        __v: version,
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
      { $set: values, $inc: { __v: 1 } },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated)
      throw httpError(
        409,
        "WEDDING_CONFLICT",
        "These details changed in another tab. Reload the latest details before saving.",
      );
    const family = await Family.findById(updated.family);
    res.json({ data: workspaceData(updated, family, userId) });
  });
  return router;
}
