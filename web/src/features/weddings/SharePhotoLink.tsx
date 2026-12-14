import { Icon } from "../../components/ui/Icon";
import type { UploadGrant } from "../../lib/media";
import { PlanningDialog } from "./PlanningDialog";

export function SharePhotoLink({
  selectedGrant,
  qrDataUrl,
  loading,
  error,
  copyStatus,
  onClose,
  onRetry,
  onCopy,
}: {
  selectedGrant: UploadGrant;
  qrDataUrl?: string;
  loading: boolean;
  error: string;
  copyStatus: string;
  onClose: () => void;
  onRetry: () => void;
  onCopy: (url: string) => void;
}) {
  return (
    <PlanningDialog title="Share photo upload link" onClose={onClose}>
      <div className="media-share-dialog">
        {loading && !qrDataUrl && <p role="status">Generating QR code…</p>}
        {Boolean(error) && !qrDataUrl && (
          <p role="alert">
            {error}{" "}
            <button className="ws-button" onClick={onRetry}>
              Try again
            </button>
          </p>
        )}
        {qrDataUrl && (
          <img
            className="media-qr"
            src={qrDataUrl}
            width="240"
            height="240"
            alt="QR code for guest photo uploads"
          />
        )}
        <p>
          Scan the QR code or open the link to upload photos. No account is
          needed.
        </p>
        <label>
          Guest upload link
          <input
            readOnly
            value={selectedGrant.url}
            onFocus={(event) => event.target.select()}
          />
        </label>
        <div className="media-grant-actions">
          <button
            type="button"
            className="ws-button ws-primary"
            onClick={() => onCopy(selectedGrant.url)}
          >
            <Icon name="link" />
            Copy upload link
          </button>
          <a
            href={selectedGrant.url}
            className="ws-button"
            target="_blank"
            rel="noreferrer"
          >
            Open upload page
          </a>
          {qrDataUrl && (
            <a
              className="ws-button"
              href={qrDataUrl}
              download="wedding-photo-qr.png"
            >
              Download QR code
            </a>
          )}
        </div>
        <p role="status">{copyStatus}</p>
        <p className="media-muted">
          Up to {selectedGrant.limit} photos. Expires{" "}
          {new Date(selectedGrant.expiresAt).toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          })}{" "}
          IST.
        </p>
      </div>
    </PlanningDialog>
  );
}
