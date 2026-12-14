import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Icon } from "../../components/ui/Icon";
import { apiMessage } from "../../lib/api";
import { canOrganize } from "../../lib/weddings";
import type { Workspace } from "../../lib/weddings";
import {
  createUploadLink,
  getUploadLink,
  getPhotos,
  moderatePhoto,
  revokeUploadLink,
} from "../../lib/media";
import type { Photo, PhotoState, UploadGrant } from "../../lib/media";
import { PlanningDialog } from "./PlanningDialog";
import { PhotoUploadLinks } from "./PhotoUploadLinks";
import { SharePhotoLink } from "./SharePhotoLink";
import { PhotoCard } from "./PhotoCard";

export function PhotosPage({
  userId,
  data,
}: {
  userId: string;
  data: Workspace;
}) {
  const organizer = canOrganize(data.role);
  const photoStates: PhotoState[] = organizer
    ? ["pending", "approved", "rejected"]
    : ["approved"];
  const [state, setState] = useState<PhotoState>(
    organizer ? "pending" : "approved",
  );
  const [page, setPage] = useState(1);
  const [linkEditor, setLinkEditor] = useState(false);
  const [selectedGrant, setSelectedGrant] = useState<UploadGrant | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const [copyStatus, setCopyStatus] = useState("");
  const cache = useQueryClient();
  // A role change must not leave a private moderation view visible from old client state.
  const visibleState = organizer ? state : "approved";
  const query = useQuery({
    queryKey: ["photos", userId, visibleState, page],
    queryFn: ({ signal }) => getPhotos(visibleState, page, signal),
    staleTime: 15000,
    refetchInterval:
      selectedPhoto || linkEditor || selectedGrant ? false : 30000,
    refetchIntervalInBackground: false,
  });
  const canModerate = organizer && Boolean(query.data?.canModerate);
  const grantDetails = useQuery({
    queryKey: ["upload-link", userId, selectedGrant?.id],
    queryFn: ({ signal }) => getUploadLink(selectedGrant!.id, signal),
    enabled: canModerate && Boolean(selectedGrant),
    staleTime: 60000,
  });
  const qrDataUrl = selectedGrant?.qrDataUrl || grantDetails.data?.qrDataUrl;

  const linkForm = useForm({ defaultValues: { days: 7, limit: 100 } });
  async function refreshPhotos() {
    await Promise.all([
      cache.invalidateQueries({ queryKey: ["photos", userId] }),
      cache.invalidateQueries({
        queryKey: ["public-photos", data.wedding!.publicId],
      }),
    ]);
  }
  const moderation = useMutation({
    mutationFn: ({
      photo,
      action,
    }: {
      photo: Photo;
      action: "approve" | "reject" | "unpublish";
    }) => moderatePhoto(photo.id, action, photo.version),
    onSuccess: async () => {
      setSelectedPhoto(null);
      await refreshPhotos();
    },
    onError: () => {
      void refreshPhotos();
    },
  });
  const createLink = useMutation({
    mutationFn: createUploadLink,
    onSuccess: async (grant) => {
      setLinkEditor(false);
      setSelectedGrant(grant);
      setCopyStatus("");
      await refreshPhotos();
    },
  });
  const revokeLink = useMutation({
    mutationFn: revokeUploadLink,
    onSuccess: refreshPhotos,
  });
  async function copyLink(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus("Upload link copied.");
    } catch {
      setCopyStatus("Select and copy the upload link below.");
    }
  }
  return (
    <div className="media-page">
      <div className="dash-page-heading">
        <div>
          <h1>Photos & gallery</h1>
          <p>
            {canModerate
              ? "Review guest uploads and publish approved photos to the gallery."
              : "View photos approved by the wedding organizers."}
          </p>
        </div>
        {canModerate && (
          <button
            type="button"
            className="ws-button ws-primary"
            disabled={!query.data?.configured}
            onClick={() => {
              createLink.reset();
              linkForm.reset();
              setLinkEditor(true);
            }}
          >
            <Icon name="plus" />
            Create upload link
          </button>
        )}
      </div>
      {query.data && !query.data.configured && (
        <div className="media-notice" role="status">
          <Icon name="camera" />
          <p>
            Photo uploads aren’t available right now. Existing approved photos
            remain in the gallery.
          </p>
        </div>
      )}
      <div className="media-toolbar">
        <div className="dash-tabs" aria-label="Photo moderation views">
          {photoStates.map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={visibleState === value}
              className={visibleState === value ? "is-active" : ""}
              onClick={() => {
                setState(value);
                setPage(1);
                moderation.reset();
              }}
            >
              {value === "pending"
                ? "Awaiting review"
                : value === "approved"
                  ? "Approved gallery"
                  : "Rejected"}
            </button>
          ))}
        </div>
        <Link
          className="ws-text-link"
          to={"/w/" + data.wedding!.publicId + "#guest-gallery"}
        >
          View guest gallery <Icon name="arrow" />
        </Link>
      </div>
      {(query.isError || moderation.isError) && (
        <div className="media-notice is-error" role="alert">
          <p>{apiMessage(moderation.error || query.error)}</p>
          <button
            type="button"
            className="ws-button"
            onClick={() => {
              moderation.reset();
              void query.refetch();
            }}
          >
            Refresh photos
          </button>
        </div>
      )}
      {query.isPending ? (
        <div className="media-empty" role="status">
          <Icon name="camera" />
          <p>Opening your wedding photos…</p>
        </div>
      ) : query.data && query.data.photos.length === 0 ? (
        <div className="media-empty">
          <Icon name="camera" />
          <h2>
            {visibleState === "pending"
              ? "No photos waiting for review"
              : visibleState === "approved"
                ? "No approved photos yet"
                : "No rejected photos"}
          </h2>
          <p>
            {visibleState === "pending"
              ? "Guest uploads will appear here before anyone can view them publicly."
              : visibleState === "approved"
                ? "Only photos approved by an organizer appear on the guest website."
                : "Photos you reject stay out of the public gallery."}
          </p>
        </div>
      ) : null}
      {query.data && query.data.photos.length > 0 && (
        <div className="media-photo-grid">
          {query.data.photos.map((photo, index) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              first={index === 0}
              imageFailed={failedImages.includes(photo.id + photo.url)}
              canModerate={canModerate}
              saving={moderation.isPending}
              onOpen={() => setSelectedPhoto(photo)}
              onImageError={() =>
                setFailedImages((current) => [...current, photo.id + photo.url])
              }
              onReload={() => {
                setFailedImages((current) =>
                  current.filter((key) => key !== photo.id + photo.url),
                );
                void query.refetch();
              }}
              onModerate={(action) => moderation.mutate({ photo, action })}
            />
          ))}
        </div>
      )}
      {query.data && query.data.total > query.data.pageSize && (
        <nav className="media-pagination" aria-label="Photo pages">
          <button
            type="button"
            className="ws-button"
            disabled={page === 1 || query.isFetching}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.ceil(query.data.total / query.data.pageSize)}
          </span>
          <button
            type="button"
            className="ws-button"
            disabled={
              page * query.data.pageSize >= query.data.total || query.isFetching
            }
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </nav>
      )}
      {canModerate && (
        <PhotoUploadLinks
          grants={query.data?.grants || []}
          revokeError={revokeLink.isError ? apiMessage(revokeLink.error) : ""}
          revoking={revokeLink.isPending}
          onShare={(grant) => {
            setCopyStatus("");
            setSelectedGrant(grant);
          }}
          onRevoke={(id) => revokeLink.mutate(id)}
        />
      )}
      {linkEditor && canModerate && (
        <PlanningDialog
          title="Create guest upload link"
          onClose={() => {
            if (!createLink.isPending) setLinkEditor(false);
          }}
        >
          <form
            className="media-form"
            onSubmit={linkForm.handleSubmit((values) =>
              createLink.mutate(values),
            )}
          >
            <p>
              Guests with this link can upload photos. Every photo needs
              organizer approval before it becomes public.
            </p>
            <label>
              Link valid for (days)
              <input
                type="number"
                min="1"
                max="365"
                {...linkForm.register("days", {
                  required: true,
                  valueAsNumber: true,
                  min: 1,
                  max: 365,
                })}
              />
            </label>
            {linkForm.formState.errors.days && (
              <p className="ws-error" role="alert">
                Choose between 1 and 365 days.
              </p>
            )}
            <label>
              Maximum photo uploads
              <input
                type="number"
                min="1"
                max="1000"
                {...linkForm.register("limit", {
                  required: true,
                  valueAsNumber: true,
                  min: 1,
                  max: 1000,
                })}
              />
            </label>
            {linkForm.formState.errors.limit && (
              <p className="ws-error" role="alert">
                Choose between 1 and 1000 photos.
              </p>
            )}
            {createLink.isError && (
              <p className="ws-error" role="alert">
                {apiMessage(createLink.error)}
              </p>
            )}
            <button
              type="submit"
              className="ws-button ws-primary"
              disabled={createLink.isPending}
            >
              {createLink.isPending
                ? "Creating upload link…"
                : "Create upload link"}
            </button>
          </form>
        </PlanningDialog>
      )}
      {selectedGrant && canModerate && (
        <SharePhotoLink
          selectedGrant={selectedGrant}
          qrDataUrl={qrDataUrl}
          loading={grantDetails.isPending}
          error={grantDetails.isError ? apiMessage(grantDetails.error) : ""}
          copyStatus={copyStatus}
          onClose={() => setSelectedGrant(null)}
          onRetry={() => grantDetails.refetch()}
          onCopy={copyLink}
        />
      )}
      {selectedPhoto && (organizer || selectedPhoto.state === "approved") && (
        <PlanningDialog
          title={selectedPhoto.name}
          onClose={() => setSelectedPhoto(null)}
          wide
        >
          <div className="media-lightbox">
            {!failedImages.includes(
              "full" + selectedPhoto.id + selectedPhoto.url,
            ) ? (
              <img
                src={selectedPhoto.url}
                width={selectedPhoto.width || 1200}
                height={selectedPhoto.height || 900}
                alt={selectedPhoto.name}
                onError={() =>
                  setFailedImages((current) => [
                    ...current,
                    "full" + selectedPhoto.id + selectedPhoto.url,
                  ])
                }
              />
            ) : (
              <p role="status">
                This preview expired or could not be loaded. Close it and
                refresh the photos.
              </p>
            )}
            <p>
              {selectedPhoto.state === "approved"
                ? "Approved for the guest gallery."
                : "Private preview. This photo is not public."}
            </p>
          </div>
        </PlanningDialog>
      )}
    </div>
  );
}
