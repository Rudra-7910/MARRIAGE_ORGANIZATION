import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";

test(
  "email OTP is required before login, expires, limits attempts and is consumed once",
  { timeout: 120000 },
  async (t) => {
    const mongo = await MongoMemoryServer.create();
    Object.assign(process.env, {
      NODE_ENV: "test",
      MONGODB_URI: mongo.getUri("otp_auth"),
      SESSION_SECRET: "isolated-otp-test-secret-at-least-32-characters",
      APP_ORIGIN: "http://127.0.0.1:3000",
      RESEND_API_KEY: "test-only",
      RESEND_FROM: "Test <auth@example.com>",
    });
    const { connectDatabase, disconnectDatabase } =
      await import("../../config/database.js");
    const { createApp } = await import("../../app.js");
    const { User } = await import("./user.model.js");
    await connectDatabase();
    let code = "";
    const server = createServer(
      createApp({
        sendEmail: async (email) => {
          code = email.text.match(/\b\d{6}\b/)?.[0] || "";
          return { status: "submitted", providerId: "test-only" };
        },
      }),
    );
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    t.after(async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await disconnectDatabase();
      await mongo.stop();
    });
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Missing port");
    const base = "http://127.0.0.1:" + address.port + "/api/v1/auth";
    let cookie = "";
    async function request(path: string, body?: unknown) {
      const headers: Record<string, string> = {
        Origin: process.env.APP_ORIGIN!,
        Cookie: cookie,
        Connection: "close",
      };
      if (body !== undefined) {
        const csrf = await fetch(base + "/csrf", { headers });
        cookie = csrf.headers.get("set-cookie")?.split(";")[0] || cookie;
        headers.Cookie = cookie;
        headers["X-CSRF-Token"] = (await csrf.json()).data.token;
        headers["Content-Type"] = "application/json";
      }
      const response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      cookie = response.headers.get("set-cookie")?.split(";")[0] || cookie;
      return { status: response.status, body: await response.json() };
    }
    const credentials = {
      email: "otp@example.com",
      password: "Testing-only-1234",
    };
    const signup = await request("/signup", {
      ...credentials,
      name: "OTP Test",
    });
    assert.equal(signup.status, 201);
    assert.equal(signup.body.data.requiresOtp, true);
    assert.equal((await request("/me")).status, 401);
    assert.equal((await request("/otp/resend", {})).status, 429);
    const stored = await User.findOne({ email: credentials.email }).select(
      "+otpHash",
    );
    assert.ok(stored?.otpHash);
    assert.notEqual(stored.otpHash, code);
    const pendingCookie = cookie;
    cookie = "";
    assert.equal((await request("/otp/verify", { code })).status, 401);
    cookie = pendingCookie;
    const withoutCsrf = await fetch(base + "/otp/verify", {
      method: "POST",
      headers: {
        Cookie: cookie,
        Origin: process.env.APP_ORIGIN!,
        "Content-Type": "application/json",
        Connection: "close",
      },
      body: JSON.stringify({ code }),
    });
    assert.equal(withoutCsrf.status, 403);
    await withoutCsrf.json();
    const wrong = code === "111111" ? "222222" : "111111";
    assert.equal((await request("/otp/verify", { code: wrong })).status, 401);
    assert.equal((await request("/me")).status, 401);
    const simultaneous = await Promise.all([
      request("/otp/verify", { code }),
      request("/otp/verify", { code }),
    ]);
    assert.deepEqual(
      simultaneous.map((result) => result.status).sort(),
      [200, 401],
    );
    assert.equal((await request("/me")).status, 200);
    assert.equal((await request("/otp/verify", { code })).status, 401);
    await request("/logout", {});
    assert.equal(
      (await request("/login", credentials)).body.data.requiresOtp,
      true,
    );
    assert.equal((await request("/me")).status, 401);
    for (let i = 0; i < 5; i++)
      assert.equal(
        (
          await request("/otp/verify", {
            code: code === "111111" ? "222222" : "111111",
          })
        ).status,
        401,
      );
    assert.equal((await request("/otp/verify", { code })).status, 401);
    await User.updateOne(
      { email: credentials.email },
      { $set: { otpRequestedAt: new Date(0) } },
    );
    const previousCode = code;
    assert.equal((await request("/otp/resend", {})).status, 200);
    if (code !== previousCode)
      assert.equal(
        (await request("/otp/verify", { code: previousCode })).status,
        401,
      );
    await User.updateOne(
      { email: credentials.email },
      { $set: { otpExpiresAt: new Date(0) } },
    );
    assert.equal((await request("/otp/verify", { code })).status, 401);
    assert.equal((await request("/me")).status, 401);
  },
);
