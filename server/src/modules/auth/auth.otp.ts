import type { UserDocument } from "./user.model.js";
import { Router } from "express";
import type { Request } from "express";
import {
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { checkCsrf, startUserSession } from "./auth.session.js";
import { User } from "./user.model.js";
import { httpError } from "../../middleware/error-handler.js";
import { type EmailSender } from "../invitations/mail.transport.js";
import { publicUser } from "./auth.user-data.js";

function otpHash(challenge: string, code: string) {
  return createHmac("sha256", process.env.SESSION_SECRET!)
    .update(challenge + ":" + code)
    .digest("hex");
}

function requirePendingAuth(req: Request) {
  const pending = req.session.pendingAuth;
  if (!pending || Date.now() - pending.startedAt > 10 * 60000) {
    throw httpError(
      401,
      "OTP_EXPIRED",
      "Start signing in again to request a new code.",
    );
  }
  return pending;
}

export async function issueOtp(
  req: Request,
  user: UserDocument,
  sendEmail: EmailSender,
) {
  const from = process.env.RESEND_AUTH_FROM || process.env.RESEND_FROM;
  if (!process.env.RESEND_API_KEY || !from)
    throw httpError(
      503,
      "EMAIL_UNAVAILABLE",
      "Email verification is temporarily unavailable.",
    );
  const code = randomInt(100000, 1000000).toString();
  const challenge = randomBytes(32).toString("hex");
  const now = new Date();
  const hash = otpHash(challenge, code);
  const claimed = await User.findOneAndUpdate(
    {
      _id: user._id,
      sessionVersion: user.sessionVersion || 0,
      $or: [
        { otpRequestedAt: { $exists: false } },
        { otpRequestedAt: { $lte: new Date(now.getTime() - 60000) } },
      ],
    },
    {
      $set: {
        otpHash: hash,
        otpChallenge: challenge,
        otpAttempts: 0,
        otpRequestedAt: now,
        otpExpiresAt: new Date(now.getTime() + 5 * 60000),
      },
    },
    { returnDocument: "after" },
  );
  if (!claimed)
    throw httpError(
      429,
      "OTP_COOLDOWN",
      "Wait 60 seconds before requesting another code.",
    );
  let result;
  try {
    result = await sendEmail(
      {
        from,
        to: user.email,
        subject: "Your Make My Marriage verification code",
        text:
          "Your verification code is " +
          code +
          ". It expires in 5 minutes. Do not share it. If you did not request this, ignore this email.",
        html:
          '<h1>Verify your email</h1><p>Your Make My Marriage code is:</p><p style="font-size:32px;font-weight:bold">' +
          code +
          "</p><p>Expires in 5 minutes. Do not share this code. If you did not request it, ignore this email.</p>",
      },
      "auth-otp/" + challenge,
    );
  } catch {
    // A timeout may follow provider acceptance; let the recipient verify if it arrives.
    result = { status: "unconfirmed" };
  }
  if (result.status === "failed") {
    await User.updateOne(
      { _id: user._id, otpChallenge: challenge },
      {
        $unset: {
          otpHash: 1,
          otpChallenge: 1,
          otpExpiresAt: 1,
          otpRequestedAt: 1,
        },
      },
    );
    throw httpError(
      503,
      "EMAIL_UNAVAILABLE",
      "Could not send your code. Please try again.",
    );
  }
  delete req.session.userId;
  delete req.session.sessionVersion;
  req.session.pendingAuth = {
    userId: user.id,
    challenge,
    version: user.sessionVersion || 0,
    startedAt: Date.now(),
  };
  await new Promise<void>((resolve, reject) =>
    req.session.save((error) => (error ? reject(error) : resolve())),
  );
  return {
    requiresOtp: true,
    email: user.email,
    expiresIn: 300,
    resendAfter: 60,
  };
}

export function registerOtpRoutes(router: Router, sendEmail: EmailSender) {
  const otpLimit = rateLimit({
    windowMs: 15 * 60000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many verification attempts. Try again later.",
      },
    },
  });

  router.post("/otp/verify", otpLimit, checkCsrf, async (req, res) => {
    const { code } = z
      .object({ code: z.string().regex(/^\d{6}$/) })
      .strict()
      .parse(req.body);
    const pending = requirePendingAuth(req);
    const candidate = await User.findOneAndUpdate(
      {
        _id: pending.userId,
        sessionVersion: pending.version,
        otpChallenge: pending.challenge,
        otpExpiresAt: { $gt: new Date() },
        otpAttempts: { $lt: 5 },
      },
      { $inc: { otpAttempts: 1 } },
      { returnDocument: "after" },
    ).select("+otpHash +sessionVersion");
    const expected = otpHash(pending.challenge, code);
    if (
      !candidate?.otpHash ||
      !timingSafeEqual(Buffer.from(candidate.otpHash), Buffer.from(expected))
    )
      throw httpError(
        401,
        "INVALID_OTP",
        "Incorrect or expired code. Each code allows five attempts.",
      );
    // Consume once atomically: two correct simultaneous requests cannot both log in.
    const user = await User.findOneAndUpdate(
      {
        _id: pending.userId,
        sessionVersion: pending.version,
        otpChallenge: pending.challenge,
        otpHash: expected,
        otpExpiresAt: { $gt: new Date() },
      },
      {
        $unset: {
          otpHash: 1,
          otpChallenge: 1,
          otpExpiresAt: 1,
          otpRequestedAt: 1,
        },
      },
      { returnDocument: "after" },
    ).select("+sessionVersion");
    if (!user)
      throw httpError(
        401,
        "INVALID_OTP",
        "This code has expired or was already used.",
      );
    await startUserSession(req, user.id, user.sessionVersion || 0);
    res.json({ data: publicUser(user) });
  });

  router.post("/otp/resend", otpLimit, checkCsrf, async (req, res) => {
    const pending = requirePendingAuth(req);
    const user = await User.findOne({
      _id: pending.userId,
      otpChallenge: pending.challenge,
      sessionVersion: pending.version,
    }).select("+sessionVersion");
    if (!user)
      throw httpError(
        401,
        "OTP_EXPIRED",
        "Start signing in again to request a new code.",
      );
    const startedAt = pending.startedAt;
    const data = await issueOtp(req, user, sendEmail);
    req.session.pendingAuth!.startedAt = startedAt;
    res.json({ data });
  });
}
