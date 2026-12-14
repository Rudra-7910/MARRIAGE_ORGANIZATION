import { apiMessage } from "../../lib/api";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Icon } from "../../components/ui/Icon";
import { directions, weddingDate } from "../../lib/weddings";
import type { Workspace } from "../../lib/weddings";
import {
  invitationLabels,
  previewInvitation,
  retryInvitation,
  sendInvitation,
} from "../../lib/invitations";
import type { InvitationDraft } from "../../lib/invitations";

const emailSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, "Add an email subject.")
    .max(240)
    .refine(
      (value) => !value.includes("\r") && !value.includes("\n"),
      "Use one line for the subject.",
    ),
  message: z.string().trim().min(1, "Add a personal note.").max(3000),
});

export function InvitationEditor({
  draft,
  data,
  userId,
  onReload,
}: {
  draft: InvitationDraft;
  data: Workspace;
  userId: string;
  onReload: () => void;
}) {
  const wedding = data.wedding!;
  const guest = draft.guest;
  const cache = useQueryClient();
  const form = useForm({
    resolver: zodResolver(emailSchema),
    mode: "onChange",
    defaultValues: { subject: draft.subject, message: draft.message },
  });
  const subject = form.watch("subject");
  const message = form.watch("message");
  const [previewValues, setPreviewValues] = useState({ subject, message });
  useEffect(() => {
    const timeout = setTimeout(
      () => setPreviewValues({ subject, message }),
      500,
    );
    return () => clearTimeout(timeout);
  }, [subject, message]);
  const notSent = guest.status === "not_sent";
  const validPreview = emailSchema.safeParse(previewValues).success;
  const preview = useQuery({
    queryKey: [
      "invitation-preview",
      userId,
      guest.id,
      guest.version,
      draft.weddingVersion,
      previewValues,
    ],
    queryFn: () =>
      previewInvitation(guest.id, {
        ...previewValues,
        version: guest.version,
        weddingVersion: draft.weddingVersion,
      }),
    enabled: notSent && validPreview,
  });
  const previewPending =
    notSent &&
    (preview.isFetching ||
      subject !== previewValues.subject ||
      message !== previewValues.message);
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof emailSchema>) =>
      notSent
        ? sendInvitation(guest.id, {
            ...values,
            version: guest.version,
            weddingVersion: draft.weddingVersion,
          })
        : retryInvitation(guest.id, guest.version),
    onSettled: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["invitation", userId, guest.id] }),
        cache.invalidateQueries({ queryKey: ["guests", userId] }),
      ]);
    },
  });
  const changedWedding = notSent && wedding.version !== draft.weddingVersion;
  const blocked =
    mutation.isPending ||
    !draft.emailConfigured ||
    Boolean(draft.access?.revoked) ||
    changedWedding ||
    (!notSent && !guest.canRetry) ||
    (notSent && (!validPreview || previewPending || preview.isError));
  let sendLabel = "Send invitation now";
  if (mutation.isPending || guest.status === "sending")
    sendLabel = "Submitting…";
  else if (guest.status === "submitted") sendLabel = "Invitation submitted";
  else if (guest.canRetry) sendLabel = "Retry safely";
  else if (!notSent) sendLabel = "Check required";
  return (
    <div className="invite-page">
      <Link className="invite-breadcrumb" to="/app/guests">
        <Icon name="people" />
        Guests & Invites <span>/</span>
        {guest.name}
      </Link>
      <div className="dash-page-heading">
        <div>
          <h1>Send email invitation</h1>
          <p>Review the recipient and invitation details before sending.</p>
        </div>
        <span
          className={
            "invite-status " + (mutation.isPending ? "sending" : guest.status)
          }
          role="status"
        >
          {mutation.isPending ? "Submitting…" : invitationLabels[guest.status]}
        </span>
      </div>
      {draft.access?.revoked && (
        <p className="invite-notice" role="status">
          This family’s personal link is withdrawn. Re-enable it above before
          sending or retrying the invitation.
        </p>
      )}
      {!draft.emailConfigured && (
        <p className="invite-notice" role="status">
          <Icon name="mail" />
          <span>
            <strong>Email sender isn’t configured.</strong> Preview is
            available. Configure RESEND_API_KEY and RESEND_FROM in server/.env
            and restart the server before sending.
          </span>
          <button className="ws-button" onClick={onReload}>
            Refresh configuration
          </button>
        </p>
      )}
      {changedWedding && (
        <div className="invite-notice" role="alert">
          Wedding details have changed. Reload this draft to preview the latest
          details before sending.
          <button className="ws-button" onClick={onReload}>
            Reload draft
          </button>
        </div>
      )}
      {guest.status === "submitted" && (
        <p className="invite-success" role="status">
          <Icon name="circle-check" />
          <span>
            <strong>Submitted to Resend.</strong> Accepted on{" "}
            {new Date(guest.submittedAt!).toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST. This confirms provider acceptance; inbox delivery isn’t tracked
            in V1.
          </span>
        </p>
      )}
      {guest.error && (
        <p className="invite-notice" role="alert">
          <Icon name="flag" />
          <span>{guest.error}</span>
        </p>
      )}
      <div className="invite-composer-grid">
        <form
          className="ws-form invite-compose"
          onSubmit={form.handleSubmit((values) => {
            if (!blocked) mutation.mutate(values);
          })}
        >
          <section className="dash-card invite-editor-card">
            <h2>
              <b>1</b>Recipient details
            </h2>
            <dl className="invite-details">
              <div>
                <dt>Guest / family</dt>
                <dd>{guest.name}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{guest.email}</dd>
              </div>
              <div>
                <dt>Family side</dt>
                <dd>
                  <span className={"invite-side " + guest.side.toLowerCase()}>
                    {guest.side === "Both"
                      ? "Both sides"
                      : guest.side + "’s side"}
                  </span>
                </dd>
              </div>
            </dl>
            <p className="invite-caption">
              Saved in your guest directory.{" "}
              {guest.canEdit ? (
                <Link to="/app/guests">Edit contact details there.</Link>
              ) : (
                "Recipient locked after submission or an uncertain attempt."
              )}
            </p>
          </section>
          <section className="dash-card invite-editor-card">
            <h2>
              <b>2</b>Subject & personal note
            </h2>
            <fieldset
              disabled={!notSent || mutation.isPending}
              className="invite-email-fields"
            >
              <label>
                Email subject
                <input maxLength={240} {...form.register("subject")} />
                {form.formState.errors.subject && (
                  <small role="alert">
                    {form.formState.errors.subject.message}
                  </small>
                )}
              </label>
              <label>
                A note from your family
                <textarea
                  rows={6}
                  maxLength={3000}
                  {...form.register("message")}
                />
                {form.formState.errors.message && (
                  <small role="alert">
                    {form.formState.errors.message.message}
                  </small>
                )}
              </label>
            </fieldset>
            <p className="invite-caption">
              {notSent
                ? "The greeting and wedding details are added automatically. Your note can be in English or Hindi."
                : "This is the saved email from the original attempt. A safe retry sends this exact content."}
            </p>
          </section>
          <section className="dash-card invite-editor-card">
            <h2>
              <b>3</b>Wedding details, included
            </h2>
            {notSent ? (
              <dl className="invite-details">
                <div>
                  <dt>The couple</dt>
                  <dd>
                    {wedding.brideName} & {wedding.groomName}
                  </dd>
                </div>
                <div>
                  <dt>Ceremony</dt>
                  <dd>
                    {weddingDate(wedding.date)} · {wedding.startTime} IST
                  </dd>
                </div>
                <div>
                  <dt>Venue</dt>
                  <dd>
                    {wedding.venue}
                    <small>
                      {wedding.address}, {wedding.city}
                    </small>
                  </dd>
                </div>
                <div>
                  <dt>Directions</dt>
                  <dd>
                    <a
                      href={directions(wedding)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Google Maps ↗
                    </a>
                  </dd>
                </div>
                <div>
                  <dt>Family contact</dt>
                  <dd>
                    {wedding.contactRole}
                    <small>{wedding.phone}</small>
                  </dd>
                </div>
                {wedding.youtube && (
                  <div>
                    <dt>Livestream</dt>
                    <dd>YouTube link included</dd>
                  </div>
                )}
                <div>
                  <dt>Guest website</dt>
                  <dd>
                    <a
                      href={draft.access?.url || "/w/" + wedding.publicId}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {draft.access?.url
                        ? "Preview this family’s website ↗"
                        : "Open public wedding website ↗"}
                    </a>
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="invite-caption">
                The preview shows the wedding details saved at the first
                attempt. The linked guest website always shows the latest
                wedding details.
              </p>
            )}
          </section>
          {mutation.isError && (
            <p className="ws-form-error" role="alert">
              {apiMessage(mutation.error)} Reload the status before trying
              again.
              <button type="button" className="ws-button" onClick={onReload}>
                Refresh status
              </button>
            </p>
          )}
          <div className="invite-actions">
            <button className="ws-button ws-primary" disabled={blocked}>
              <Icon name="mail" />
              {sendLabel}
            </button>
            <Link className="ws-button" to="/app/guests">
              Back to guests
            </Link>
            {!notSent && (
              <button
                type="button"
                className="ws-button"
                onClick={onReload}
                disabled={mutation.isPending}
              >
                Refresh status
              </button>
            )}
          </div>
          <p className="invite-caption">
            Sent individually through Resend. No automatic reminders or
            scheduling. “Submitted” means accepted by the provider, not
            delivered.
          </p>
        </form>
        <aside className="invite-preview-panel" aria-label="Email preview">
          <div className="invite-preview-heading">
            <span>{notSent ? "Email preview" : "Saved email preview"}</span>
            <small>
              {notSent && !validPreview
                ? "Complete subject and note to update"
                : previewPending
                  ? "Updating…"
                  : "Exactly what we send"}
            </small>
          </div>
          {notSent && preview.isError && (
            <p className="ws-form-error" role="alert">
              {apiMessage(preview.error)}{" "}
              <button className="ws-button" onClick={() => preview.refetch()}>
                Refresh preview
              </button>
            </p>
          )}
          <iframe
            title="Wedding invitation email preview"
            sandbox=""
            srcDoc={notSent ? preview.data?.html || draft.html : draft.html}
            className="invite-preview-frame"
          />
          <p className="invite-caption">
            Email app appearance may vary. Guests open the wedding website
            without signing in.
          </p>
        </aside>
      </div>
    </div>
  );
}
