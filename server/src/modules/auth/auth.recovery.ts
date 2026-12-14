import { Router } from "express";
import { createHash, randomBytes } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { checkCsrf } from "./auth.session.js";
import { User } from "./user.model.js";
import { httpError } from "../../middleware/error-handler.js";
import { logger } from "../../config/logger.js";
import { passwordResetEmail } from "./auth.email.js";
import { type EmailSender } from "../invitations/mail.transport.js";
import { email, password } from "./auth.inputs.js";

export function registerRecoveryRoutes(router: Router, sendEmail: EmailSender) {
  const recoveryLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many recovery attempts. Try again in 15 minutes.",
      },
    },
  });

  router.post(
    "/forgot-password",
    recoveryLimit,
    checkCsrf,
    async (req, res) => {
      const values = z.object({ email }).strict().parse(req.body);
      if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM)
        throw httpError(
          503,
          "EMAIL_UNAVAILABLE",
          "Password recovery is temporarily unavailable. Please contact support.",
        );
      const now = new Date();
      const token = randomBytes(32).toString("hex");
      // One atomic cooldown also prevents email flooding through different IPs.
      const user = await User.findOneAndUpdate(
        {
          email: values.email,
          $or: [
            { resetRequestedAt: { $exists: false } },
            { resetRequestedAt: { $lte: new Date(now.getTime() - 5 * 60000) } },
          ],
        },
        {
          $set: {
            resetTokenHash: createHash("sha256").update(token).digest("hex"),
            resetExpiresAt: new Date(now.getTime() + 15 * 60000),
            resetRequestedAt: now,
          },
        },
        { returnDocument: "after" },
      );
      if (user) {
        const content = await passwordResetEmail(
          process.env.APP_ORIGIN! + "/reset-password#" + token,
        );
        try {
          const result = await sendEmail(
            {
              from: process.env.RESEND_FROM,
              to: user.email,
              subject: "Reset your Make My Marriage password",
              ...content,
            },
            "password-reset/" +
              createHash("sha256").update(token).digest("hex"),
          );
          if (result.status !== "submitted")
            logger.warn("Password recovery email was not confirmed.");
        } catch {
          logger.warn("Password recovery email was not confirmed.");
        }
      }
      // Match the response for unknown addresses and requests inside the cooldown.
      res.json({
        data: {
          message:
            "If an account matches that email, a reset link will arrive shortly. Check spam too, and wait five minutes before requesting another.",
        },
      });
    },
  );

  router.post("/reset-password", recoveryLimit, checkCsrf, async (req, res) => {
    const values = z
      .object({ token: z.hex().length(64).lowercase(), password })
      .strict()
      .parse(req.body);
    // findOneAndUpdate does not run the save hook: hash first, then consume once.
    const passwordHash = await bcrypt.hash(values.password, 12);
    const user = await User.findOneAndUpdate(
      {
        resetTokenHash: createHash("sha256").update(values.token).digest("hex"),
        resetExpiresAt: { $gt: new Date() },
      },
      {
        $set: { passwordHash },
        $unset: { resetTokenHash: 1, resetExpiresAt: 1 },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    );

    if (!user)
      throw httpError(
        400,
        "RESET_UNAVAILABLE",
        "This reset link is invalid, expired or already used. Request a new one.",
      );
    req.app.locals.realtime?.disconnectUser(user.id);
    res.json({
      data: { message: "Password updated. Sign in with your new password." },
    });
  });
}
