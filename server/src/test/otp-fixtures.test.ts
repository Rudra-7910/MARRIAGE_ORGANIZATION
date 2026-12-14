import type { EmailSender } from "../modules/invitations/invitation.email.js";

const codes = new Map<string, string>();

export function testEmailSender(sender?: EmailSender): EmailSender {
  process.env.RESEND_API_KEY ||= "isolated-test-key";
  process.env.RESEND_FROM ||= "Test <auth@example.com>";
  return async (email, key) => {
    if (email.subject === "Your Make My Marriage verification code") {
      const code = email.text.match(/\b\d{6}\b/)?.[0];
      if (!code) throw new Error("Missing test verification code");
      codes.set(email.to, code);
      return { status: "submitted", providerId: "test-otp" };
    }
    return sender
      ? sender(email, key)
      : { status: "failed", error: "Unexpected test email" };
  };
}

// Integration tests need authenticated fixtures; OTP-specific tests use raw fetch.
export const testFetch: typeof globalThis.fetch = async (input, init) => {
  const response = await globalThis.fetch(input, init);
  const url = new URL(input instanceof Request ? input.url : input.toString());
  if (!response.ok || !/\/auth\/(signup|login)$/.test(url.pathname))
    return response;
  const body = await response.clone().json();
  if (!body.data?.requiresOtp) return response;
  const headers = new Headers(init?.headers);
  headers.set(
    "Cookie",
    response.headers.get("set-cookie")?.split(";")[0] ||
      headers.get("Cookie") ||
      "",
  );
  headers.set("Content-Type", "application/json");
  url.pathname = url.pathname.replace(/\/(signup|login)$/, "/csrf");
  const csrf = await globalThis.fetch(url, { headers });
  const token = (await csrf.json()).data.token;
  if (csrf.headers.get("set-cookie"))
    headers.set("Cookie", csrf.headers.get("set-cookie")!.split(";")[0]);
  headers.set("X-CSRF-Token", token);
  url.pathname = url.pathname.replace(/\/csrf$/, "/otp/verify");
  const verified = await globalThis.fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ code: codes.get(body.data.email) }),
  });
  if (!verified.ok)
    throw new Error(
      "Fixture OTP verification failed: " + (await verified.text()),
    );
  const outgoing = new Headers(response.headers);
  outgoing.delete("content-length");
  if (verified.headers.get("set-cookie"))
    outgoing.set("set-cookie", verified.headers.get("set-cookie")!);
  return new Response(await verified.text(), {
    status: response.status,
    headers: outgoing,
  });
};
