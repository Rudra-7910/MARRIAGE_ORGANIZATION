import type { GuestDocument } from "./invitation.model.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
import { lockOrganizerAccess } from "../../middleware/wedding-access.js";
import { Router } from "express";
import mongoose from "mongoose";
import escapeStringRegexp from "escape-string-regexp";
import { z } from "zod";
import { httpError } from "../../middleware/error-handler.js";
import { checkCsrf } from "../auth/auth.session.js";
import { Guest } from "./invitation.model.js";
import { guestInput } from "./invitation.inputs.js";
import { guestDetails } from "./invitation.data.js";

export function registerGuestRoutes(router: Router) {
  router.get("/", async (req, res) => {
    const wedding = res.locals.wedding as WeddingDocument;
    const query = z
      .object({
        page: z.coerce.number().int().min(1).max(10000).default(1),
        search: z.string().trim().max(100).default(""),
        side: z.enum(["All", "Bride", "Groom", "Both"]).default("All"),
      })
      .strict()
      .parse(req.query);
    const escapedSearch = escapeStringRegexp(query.search);
    const filter: mongoose.QueryFilter<GuestDocument> = {
      wedding: wedding._id,
    };
    if (query.side !== "All") filter.side = query.side;
    if (escapedSearch) {
      const search = { $regex: escapedSearch, $options: "i" };
      filter.$or = [{ name: search }, { email: search }];
    }
    const [guests, total, counts] = await Promise.all([
      Guest.find(filter)
        .select(
          "-invitation.html -invitation.text -invitation.from -invitation.key -invitation.leaseId",
        )
        .sort({ createdAt: -1, _id: -1 })
        .skip((query.page - 1) * 20)
        .limit(20),
      Guest.countDocuments(filter),
      Guest.aggregate<{ _id: string | null; count: number }>([
        { $match: { wedding: wedding._id } },
        {
          $group: {
            _id: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$invitation.status", "sending"] },
                    { $lte: ["$invitation.leaseUntil", new Date()] },
                  ],
                },
                "unconfirmed",
                "$invitation.status",
              ],
            },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);
    const summary = { total: 0, submitted: 0, attention: 0, notSent: 0 };
    for (const row of counts) {
      summary.total += row.count;
      if (row._id === "submitted") summary.submitted += row.count;
      if (row._id === "failed" || row._id === "unconfirmed")
        summary.attention += row.count;
      if (!row._id) summary.notSent += row.count;
    }
    res.json({
      data: {
        guests: guests.map(guestDetails),
        total,
        page: query.page,
        pageSize: 20,
        summary,
        emailConfigured: Boolean(
          process.env.RESEND_API_KEY && process.env.RESEND_FROM,
        ),
      },
    });
  });
  router.post("/", checkCsrf, async (req, res) => {
    const wedding = res.locals.wedding as WeddingDocument;
    const values = guestInput.parse(req.body);
    const guest = await mongoose.connection.transaction(async (session) => {
      await lockOrganizerAccess(wedding, req.session.userId!, session);
      const [created] = await Guest.create(
        [{ ...values, wedding: wedding._id }],
        { session },
      );
      return created!;
    });
    res.status(201).json({ data: guestDetails(guest) });
  });
  router.patch("/:id", checkCsrf, async (req, res) => {
    const wedding = res.locals.wedding as WeddingDocument;
    const values = guestInput
      .extend({ version: z.number().int().min(0) })
      .strict()
      .parse(req.body);
    const guest = await Guest.findOne({
      _id: req.params.id,
      wedding: wedding._id,
    }).select("+accessNonce");
    if (!guest)
      throw httpError(404, "GUEST_NOT_FOUND", "This guest could not be found.");
    if (guest.__v !== values.version)
      throw httpError(
        409,
        "INVITATION_CONFLICT",
        "This guest or invitation changed. Reload it before continuing.",
      );
    if (!guestDetails(guest).canEdit)
      throw httpError(
        409,
        "INVITATION_LOCKED",
        "An invitation was already submitted or may be in progress. Its recipient cannot be changed.",
      );
    const updated = await mongoose.connection.transaction(async (session) => {
      await lockOrganizerAccess(wedding, req.session.userId!, session);
      const saved = await Guest.findOneAndUpdate(
        { _id: guest._id, wedding: wedding._id, __v: values.version },
        {
          $set: {
            name: values.name,
            email: values.email,
            side: values.side,
            invitation: null,
          },
          $inc: { __v: 1 },
        },
        { session, returnDocument: "after", runValidators: true },
      );
      if (!saved)
        throw httpError(
          409,
          "INVITATION_CONFLICT",
          "This guest or invitation changed. Reload it before continuing.",
        );
      return saved;
    });
    res.json({ data: guestDetails(updated) });
  });
}
