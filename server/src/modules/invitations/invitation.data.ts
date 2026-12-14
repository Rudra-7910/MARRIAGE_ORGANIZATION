import type { GuestDocument } from "./invitation.model.js";

export const leaseMs = 60000;
// Resend keeps idempotency keys for 24h. Stop earlier to allow for clock/network drift.
export const retryWindowMs = 23 * 60 * 60 * 1000;

export function guestDetails(guest: GuestDocument) {
  const invitation = guest.invitation;
  let status = invitation?.status || "not_sent";
  // A crashed send can outlive its lease without a confirmed provider result.
  if (
    invitation &&
    status === "sending" &&
    invitation.leaseUntil.getTime() <= Date.now()
  ) {
    status = "unconfirmed";
  }
  const active =
    invitation &&
    invitation.leaseUntil.getTime() > Date.now() &&
    status === "sending";
  const inWindow =
    invitation &&
    Date.now() - invitation.firstAttemptAt.getTime() < retryWindowMs;
  return {
    id: guest.id,
    name: guest.name,
    email: guest.email,
    side: guest.side,
    version: guest.__v,
    functionIds: guest.invitedFunctionIds.map(String),
    accessRevoked: guest.accessRevoked,
    status,
    canEdit: !invitation || (status === "failed" && !invitation.uncertain),
    canRetry: Boolean(
      invitation &&
      !active &&
      (status === "failed" || (status === "unconfirmed" && inWindow)),
    ),
    lastAttemptAt: invitation?.lastAttemptAt.toISOString() || null,
    submittedAt: invitation?.submittedAt?.toISOString() || null,
    error:
      status === "unconfirmed"
        ? "Acceptance is unconfirmed. Check Resend before retrying. " +
          (inWindow
            ? "A retry reuses the exact email and its key."
            : "The safe retry window has expired; sending again is blocked to prevent duplicates.")
        : invitation?.error || "",
  };
}
