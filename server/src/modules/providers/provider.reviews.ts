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
import { Provider, Review } from "./provider.models.js";
import { id, reviewInput } from "./provider.inputs.js";

export function registerProviderReviews(router: Router) {
  router.post(
    "/providers/:id/reviews",
    requireUser,
    requireWedding,
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      const values = reviewInput
        .extend({ departmentId: id })
        .strict()
        .parse(req.body);
      const providerId = id.parse(req.params.id);
      const wedding = res.locals.wedding as WeddingDocument;
      const department = wedding.planning?.departments.id(values.departmentId);
      const profile = await Provider.findOne({
        _id: providerId,
        published: true,
        hidden: false,
      });
      if (
        !profile ||
        profile.ownerId.toString() === req.session.userId ||
        !department ||
        department.status !== "Done" ||
        department.providerId?.toString() !== providerId
      )
        throw httpError(
          403,
          "REVIEW_NOT_ALLOWED",
          "Only organizers of a completed, linked service can review it.",
        );
      try {
        await mongoose.connection.transaction(async (session) => {
          const authorized = await Wedding.updateOne(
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
            { $inc: { __v: 1 } },
            { session },
          );
          if (!authorized.matchedCount)
            throw httpError(
              409,
              "REVIEW_CONFLICT",
              "The service or access changed. Reload before reviewing.",
            );
          await Review.create(
            [
              {
                provider: providerId,
                wedding: wedding._id,
                department: values.departmentId,
                author: req.session.userId,
                rating: values.rating,
                text: values.text,
              },
            ],
            { session },
          );
        });
      } catch (error) {
        if (
          error instanceof mongoose.mongo.MongoServerError &&
          error.code === 11000
        )
          throw httpError(
            409,
            "REVIEW_EXISTS",
            "This service has already been reviewed for your wedding.",
          );
        throw error;
      }
      res.status(201).json({ data: null });
    },
  );
  router.patch(
    "/providers/:id/reviews/:reviewId",
    requireUser,
    requireWedding,
    requireOrganizer,
    checkCsrf,
    async (req, res) => {
      const values = reviewInput
        .extend({ version: z.number().int().min(0) })
        .strict()
        .parse(req.body);
      const wedding = res.locals.wedding as WeddingDocument;
      const review = await Review.findOne({
        _id: id.parse(req.params.reviewId),
        provider: id.parse(req.params.id),
        wedding: wedding._id,
        author: req.session.userId,
      });
      const department =
        review && wedding.planning?.departments.id(review.department);
      if (
        !review ||
        !department ||
        department.status !== "Done" ||
        department.providerId?.toString() !== review.provider.toString()
      )
        throw httpError(
          403,
          "REVIEW_NOT_ALLOWED",
          "You cannot edit this review.",
        );
      await mongoose.connection.transaction(async (session) => {
        const authorized = await Wedding.updateOne(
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
          { $inc: { __v: 1 } },
          { session },
        );
        if (!authorized.matchedCount)
          throw httpError(
            409,
            "REVIEW_CONFLICT",
            "The service or access changed. Reload before saving.",
          );
        const updated = await Review.updateOne(
          { _id: review._id, __v: values.version, author: req.session.userId },
          {
            $set: { rating: values.rating, text: values.text },
            $inc: { __v: 1 },
          },
          { session },
        );
        if (!updated.matchedCount)
          throw httpError(
            409,
            "REVIEW_CONFLICT",
            "This review changed. Reload before saving.",
          );
      });
      res.json({ data: null });
    },
  );
}
