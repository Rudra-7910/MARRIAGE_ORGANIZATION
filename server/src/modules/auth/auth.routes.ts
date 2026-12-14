import type { UserDocument } from "./user.model.js";
import { Router } from "express";
import { randomBytes } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import {
  createSessionMiddleware,
  checkCsrf,
  cookieName,
  cookieOptions,
} from "./auth.session.js";
import { User } from "./user.model.js";
import { httpError } from "../../middleware/error-handler.js";
import {
  sendWithResend,
  type EmailSender,
} from "../invitations/mail.transport.js";
import { loginSchema, signupSchema } from "./auth.inputs.js";
import { issueOtp, registerOtpRoutes } from "./auth.otp.js";
import { registerRecoveryRoutes } from "./auth.recovery.js";
import { publicUser } from "./auth.user-data.js";

// Unknown emails still perform a password comparison to reduce timing differences.
const dummyHash = bcrypt.hashSync("unused-login-comparison", 12);

export function createAuthRouter(sendEmail: EmailSender = sendWithResend) {
  const router = Router();
  // Suitable for this single-process monolith; a shared limiter is needed before scaling instances.
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many attempts. Try again in 15 minutes.",
      },
    },
  });

  const tokenLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    // A signed-in user must always be able to obtain the token needed to log out.
    skip: (req) => Boolean(req.session.userId),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please try again later.",
      },
    },
  });
  router.use(createSessionMiddleware());
  registerOtpRoutes(router, sendEmail);

  router.get("/csrf", tokenLimit, (req, res) => {
    if (!req.session.csrfToken)
      req.session.csrfToken = randomBytes(32).toString("hex");
    res.json({ data: { token: req.session.csrfToken } });
  });

  router.get("/me", tokenLimit, async (req, res) => {
    if (!req.session.userId)
      throw httpError(401, "UNAUTHENTICATED", "Please log in to continue.");

    const user = res.locals.user as UserDocument | undefined;
    if (!user)
      throw httpError(401, "UNAUTHENTICATED", "Please log in to continue.");
    res.json({ data: publicUser(user) });
  });

  router.post("/signup", limit, checkCsrf, async (req, res) => {
    const { name, email, password } = signupSchema.parse(req.body);
    if (
      !process.env.RESEND_API_KEY ||
      !(process.env.RESEND_AUTH_FROM || process.env.RESEND_FROM)
    )
      throw httpError(
        503,
        "EMAIL_UNAVAILABLE",
        "Email verification is temporarily unavailable.",
      );
    let user;
    try {
      // The model's save hook hashes this before MongoDB receives the document.
      user = await User.create({ name, email, passwordHash: password });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      ) {
        throw httpError(
          409,
          "EMAIL_IN_USE",
          "An account already uses that email. Try logging in.",
        );
      }
      throw error;
    }
    res.status(201).json({ data: await issueOtp(req, user, sendEmail) });
  });

  router.post("/login", limit, checkCsrf, async (req, res) => {
    const result = loginSchema.safeParse(req.body);
    if (!result.success)
      throw httpError(
        422,
        "INVALID_INPUT",
        "Enter a valid email and password.",
      );
    const { email, password } = result.data;
    const user = await User.findOne({ email }).select(
      "+passwordHash +sessionVersion",
    );
    const valid = await bcrypt.compare(
      password,
      user?.passwordHash || dummyHash,
    );
    if (!user || !valid || Buffer.byteLength(password, "utf8") > 72) {
      throw httpError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is incorrect.",
      );
    }
    res.json({ data: await issueOtp(req, user, sendEmail) });
  });

  registerRecoveryRoutes(router, sendEmail);

  router.post("/logout", checkCsrf, async (req, res) => {
    await new Promise<void>((resolve, reject) =>
      req.session.destroy((error) => (error ? reject(error) : resolve())),
    );
    res.clearCookie(cookieName, cookieOptions);
    res.json({ data: null });
  });

  return router;
}
