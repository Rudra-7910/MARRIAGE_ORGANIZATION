import { apiMessage } from "../../lib/api";
import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Icon } from "../../components/ui/Icon";
import { needsSetup, signedOut } from "../../lib/weddings";
import { getGuests, invitationLabels } from "../../lib/invitations";
import type { GuestRecord } from "../../lib/invitations";
import { GuestForm } from "./GuestForm";

export function GuestsPage({ userId }: { userId: string }) {
  const [side, setSide] = useState("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<GuestRecord | "new" | null>(null);
  const query = useQuery({
    queryKey: ["guests", userId, { side, search, page }],
    queryFn: ({ signal }) => getGuests({ side, search, page }, signal),
    staleTime: 30000,
    refetchInterval: 30000,
    refetchIntervalInBackground: false,
  });
  if (signedOut(query.error)) return <Navigate to="/login" replace />;
  if (needsSetup(query.error)) return <Navigate to="/app/setup" replace />;
  return (
    <div className="invite-page">
      <div className="dash-page-heading">
        <div>
          <h1>Guests & invitations</h1>
          <p>Add guest families and send individual email invitations.</p>
        </div>
        <button className="ws-button ws-primary" onClick={() => setForm("new")}>
          <Icon name="plus" />
          Add guest / family
        </button>
      </div>
      {query.data && (
        <div className="invite-summary" aria-label="Invitation summary">
          <div>
            <span>Guest / family entries</span>
            <strong>{query.data.summary.total}</strong>
          </div>
          <div>
            <span>Not sent</span>
            <strong>{query.data.summary.notSent}</strong>
          </div>
          <div>
            <span>Submitted to provider</span>
            <strong>{query.data.summary.submitted}</strong>
          </div>
          <div>
            <span>Need attention</span>
            <strong>{query.data.summary.attention}</strong>
          </div>
        </div>
      )}
      {query.data && !query.data.emailConfigured && (
        <p className="invite-notice" role="status">
          <Icon name="mail" />
          <span>
            <strong>Email sender isn’t configured yet.</strong> You can save
            guests and preview invitations. Add RESEND_API_KEY and RESEND_FROM
            in server/.env, then restart the server to send.
          </span>
        </p>
      )}
      {form && (
        <GuestForm
          key={form === "new" ? "new" : form.id}
          guest={form === "new" ? undefined : form}
          userId={userId}
          onClose={() => setForm(null)}
        />
      )}
      <section className="dash-card invite-directory">
        <div className="invite-directory-tools">
          <div className="dash-tabs" aria-label="Filter guests by side">
            {["All", "Bride", "Groom", "Both"].map((value) => (
              <button
                key={value}
                className={side === value ? "is-active" : ""}
                aria-pressed={side === value}
                onClick={() => {
                  setSide(value);
                  setPage(1);
                }}
              >
                {value === "All"
                  ? "All families"
                  : value === "Both"
                    ? "Both sides"
                    : value + "’s side"}
              </button>
            ))}
          </div>
          <label className="invite-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search guests"
              placeholder="Search name or email"
              maxLength={100}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        {query.isPending ? (
          <p className="invite-empty" role="status">
            Loading your guest list…
          </p>
        ) : query.isError ? (
          <div className="invite-empty" role="alert">
            <p>{apiMessage(query.error)}</p>
            <button className="ws-button" onClick={() => query.refetch()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="dash-table-wrap">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Guest / family</th>
                    <th>Family side</th>
                    <th>Invitation status</th>
                    <th>Last attempt</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.guests.map((guest) => (
                    <tr key={guest.id}>
                      <td>
                        <strong>{guest.name}</strong>
                        <span className="invite-email">{guest.email}</span>
                      </td>
                      <td>
                        <span
                          className={"invite-side " + guest.side.toLowerCase()}
                        >
                          {guest.side === "Both"
                            ? "Both sides"
                            : guest.side + "’s side"}
                        </span>
                      </td>
                      <td>
                        <span className={"invite-status " + guest.status}>
                          {invitationLabels[guest.status]}
                        </span>
                      </td>
                      <td>
                        {guest.lastAttemptAt
                          ? new Date(guest.lastAttemptAt).toLocaleString(
                              "en-IN",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                                timeZone: "Asia/Kolkata",
                              },
                            ) + " IST"
                          : "—"}
                      </td>
                      <td>
                        <div className="invite-row-actions">
                          <Link
                            className="ws-button"
                            to={"/app/guests/" + guest.id + "/invitation"}
                          >
                            {guest.status === "not_sent"
                              ? "Prepare invitation"
                              : "View invitation"}
                            <Icon name="arrow" />
                          </Link>
                          {guest.canEdit && (
                            <button
                              className="ws-text-link"
                              onClick={() => setForm(guest)}
                              aria-label={"Edit " + guest.name}
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!query.data.guests.length && (
                    <tr>
                      <td colSpan={5}>
                        <div className="invite-empty">
                          <span className="dash-empty-symbol">
                            <Icon name="mail" />
                          </span>
                          <h2>
                            {search || side !== "All"
                              ? "No families match this view"
                              : "No guest families yet"}
                          </h2>
                          <p>
                            {search || side !== "All"
                              ? "Try another name or family side."
                              : "Add a guest or family with one email address. They won’t need an account to open your wedding website."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="invite-pagination">
              <span>
                {query.data.total} matching entries · Page {page}
              </span>
              <div>
                <button
                  className="ws-button"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Previous
                </button>
                <button
                  className="ws-button"
                  disabled={page * query.data.pageSize >= query.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>
      <p className="invite-caption">
        One entry can represent a whole family. No RSVP, guest limits or
        registration for your guests.
      </p>
    </div>
  );
}

export { InvitationPage } from "./InvitationPage";
