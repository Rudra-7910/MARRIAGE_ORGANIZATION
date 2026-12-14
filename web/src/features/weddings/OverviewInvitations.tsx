import { apiMessage } from "../../lib/api";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { invitationLabels } from "../../lib/invitations";
import type { GuestList } from "../../lib/invitations";
import type { UseQueryResult } from "@tanstack/react-query";

export function OverviewInvitations({
  invitations,
}: {
  invitations: UseQueryResult<GuestList>;
}) {
  return (
    <section className="celebration-invitation-summary">
      <div className="celebration-card-heading">
        <div>
          <h2>Guests & invitations</h2>
        </div>
        <Link className="ws-text-link" to="/app/guests">
          View all families <Icon name="arrow" />
        </Link>
      </div>
      {invitations.isPending ? (
        <p className="celebration-empty" role="status">
          Loading your saved invitations…
        </p>
      ) : invitations.isError ? (
        <div className="celebration-empty" role="alert">
          <p>{apiMessage(invitations.error)}</p>
          <button className="ws-button" onClick={() => invitations.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        invitations.data && (
          <>
            <div className="celebration-invitation-metrics">
              {[
                {
                  label: "Family entries",
                  value: invitations.data.summary.total,
                  note: "Your saved guest list",
                },
                {
                  label: "Submitted",
                  value: invitations.data.summary.submitted,
                  note: "Accepted by email provider",
                },
                {
                  label: "Not sent",
                  value: invitations.data.summary.notSent,
                  note: "Ready for a personal invitation",
                },
                {
                  label: "Need attention",
                  value: invitations.data.summary.attention,
                  note: "Failed or unconfirmed attempts",
                },
              ].map((metric) => (
                <div key={metric.label}>
                  <span>{metric.label}</span>
                  <strong>{metric.value}</strong>
                  <small>{metric.note}</small>
                </div>
              ))}
            </div>
            {invitations.data.guests.length ? (
              <div className="dash-table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Guest / family</th>
                      <th>Side</th>
                      <th>Email status</th>
                      <th>
                        <span className="sr-only">View invitation</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invitations.data.guests.slice(0, 5).map((guest) => (
                      <tr key={guest.id}>
                        <td>
                          <strong>{guest.name}</strong>
                          <small className="invite-email">{guest.email}</small>
                        </td>
                        <td>
                          <span
                            className={
                              "invite-side " + guest.side.toLowerCase()
                            }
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
                          <Link
                            className="ws-button"
                            to={"/app/guests/" + guest.id + "/invitation"}
                            aria-label={"View invitation for " + guest.name}
                          >
                            <Icon name="eye" />
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="celebration-empty">
                <Icon name="mail" />
                <h3>No guest families yet</h3>
                <p>
                  Add a guest or family with an email address to prepare their
                  invitation.
                </p>
                <Link className="ws-button ws-primary" to="/app/guests">
                  Add your first guest <Icon name="plus" />
                </Link>
              </div>
            )}
            <p className="celebration-caption">
              Submitted means accepted by the email provider. Inbox delivery is
              not tracked.
            </p>
          </>
        )
      )}
    </section>
  );
}
