import { Icon } from "../../components/ui/Icon";
import type { UploadGrant } from "../../lib/media";

export function PhotoUploadLinks({
  grants,
  revokeError,
  revoking,
  onShare,
  onRevoke,
}: {
  grants: UploadGrant[];
  revokeError: string;
  revoking: boolean;
  onShare: (grant: UploadGrant) => void;
  onRevoke: (id: string) => void;
}) {
  return (
    <section className="media-sharing">
      <div className="media-section-heading">
        <div>
          <h2>Guest upload links</h2>
          <p>
            Share a QR code or link. Guests can contribute without creating an
            account.
          </p>
        </div>
      </div>
      {Boolean(revokeError) && (
        <p className="ws-error" role="alert">
          {revokeError}
        </p>
      )}
      {!grants.length ? (
        <p className="media-muted">
          Create an upload link when you’re ready to collect photos.
        </p>
      ) : (
        <div className="media-grant-list">
          {grants.map((grant) => {
            const expired = new Date(grant.expiresAt).getTime() <= Date.now();
            return (
              <article className="media-grant" key={grant.id}>
                <div>
                  <h3>
                    {grant.revoked
                      ? "Revoked upload link"
                      : expired
                        ? "Expired upload link"
                        : "Guest photo upload"}
                  </h3>
                  <p>
                    {grant.used} of {grant.limit} photo slots used. Expires{" "}
                    {new Date(grant.expiresAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                      timeZone: "Asia/Kolkata",
                    })}{" "}
                    IST.
                  </p>
                </div>
                <div className="media-grant-actions">
                  {!grant.revoked && !expired && (
                    <button
                      type="button"
                      className="ws-button"
                      onClick={() => onShare(grant)}
                    >
                      <Icon name="link" />
                      Share link & QR
                    </button>
                  )}
                  {!grant.revoked && (
                    <button
                      type="button"
                      className="ws-button"
                      disabled={revoking}
                      onClick={() => onRevoke(grant.id)}
                    >
                      Revoke link
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
