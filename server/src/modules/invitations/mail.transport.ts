import { Resend } from "resend";
import { z } from "zod";

export type EmailPayload = {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
};
export type SendResult =
  | { status: "submitted"; providerId: string }
  | { status: "failed" | "unconfirmed"; error: string };
export type EmailSender = (
  email: EmailPayload,
  key: string,
) => Promise<SendResult>;

// The SDK handles HTTP and response types. Our application still owns send safety.
export const sendWithResend: EmailSender = async (email, key) => {
  if (!process.env.RESEND_API_KEY)
    return { status: "failed", error: "Email sending is not configured." };
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send(
    { ...email, to: [email.to] },
    { idempotencyKey: key, signal: AbortSignal.timeout(10000) },
  );
  const accepted = z.object({ id: z.string().min(1) }).safeParse(data);
  if (accepted.success)
    return { status: "submitted", providerId: accepted.data.id };

  // Timeouts/server errors do not prove rejection. Reuse the saved key on retry.
  const status = error?.statusCode;
  if (!status || status >= 500 || status === 408 || status === 409)
    return {
      status: "unconfirmed",
      error:
        "The provider result is unclear. Check Resend; a safe retry keeps the same invitation key.",
    };
  if (status === 429)
    return {
      status: "failed",
      error:
        "The email provider is busy or its quota is reached. Wait a little before retrying.",
    };
  return {
    status: "failed",
    error:
      "Resend rejected this email. Check the recipient, API key, verified sender and account restrictions before retrying.",
  };
};
