import { Icon } from "../../components/ui/Icon";
import type { Photo } from "../../lib/media";

export function PhotoCard({
  photo,
  first,
  imageFailed,
  canModerate,
  saving,
  onOpen,
  onImageError,
  onReload,
  onModerate,
}: {
  photo: Photo;
  first: boolean;
  imageFailed: boolean;
  canModerate: boolean;
  saving: boolean;
  onOpen: () => void;
  onImageError: () => void;
  onReload: () => void;
  onModerate: (action: "approve" | "reject" | "unpublish") => void;
}) {
  return (
    <article className="media-photo">
      {photo.url && !imageFailed ? (
        <button
          type="button"
          className="media-photo-preview"
          aria-label={"View photo " + photo.name}
          onClick={onOpen}
        >
          <img
            src={photo.url}
            width={photo.width || 1200}
            height={photo.height || 900}
            alt={photo.name}
            loading={first ? "eager" : "lazy"}
            fetchPriority={first ? "high" : "auto"}
            onError={onImageError}
          />
        </button>
      ) : (
        <div className="media-photo-unavailable">
          <Icon name="camera" />
          <p>
            {photo.state === "uploading"
              ? "Upload in progress"
              : photo.state === "verifying"
                ? "Checking photo"
                : "Preview unavailable"}
          </p>
          {photo.url && (
            <button type="button" className="ws-text-link" onClick={onReload}>
              Reload preview
            </button>
          )}
        </div>
      )}
      <div className="media-photo-caption">
        <strong title={photo.name}>{photo.name}</strong>
        <span>
          {photo.state === "pending"
            ? "Awaiting approval"
            : photo.state === "approved"
              ? "Visible to guests"
              : photo.state === "rejected"
                ? "Hidden from guests"
                : "Not public"}
        </span>
      </div>
      {canModerate && photo.state === "pending" && (
        <div className="media-photo-actions">
          <button
            type="button"
            className="ws-button ws-primary"
            disabled={saving}
            onClick={() => onModerate("approve")}
          >
            <Icon name="check" />
            Approve
          </button>
          <button
            type="button"
            className="ws-button"
            disabled={saving}
            onClick={() => onModerate("reject")}
          >
            Reject
          </button>
        </div>
      )}
      {canModerate && photo.state === "approved" && (
        <div className="media-photo-actions">
          <button
            type="button"
            className="ws-button"
            disabled={saving}
            onClick={() => onModerate("unpublish")}
          >
            Unpublish photo
          </button>
        </div>
      )}
    </article>
  );
}
