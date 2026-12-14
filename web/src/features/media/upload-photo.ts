import { apiMessage } from "../../lib/api";
import {
  authorizeUpload,
  completeUpload,
  putPhoto,
  renewUpload,
} from "../../lib/media";
import type { AuthorizedUpload } from "../../lib/media";

export type UploadItem = {
  id: string;
  file: File;
  state: "ready" | "uploading" | "checking" | "pending" | "failed";
  percent: number;
  error: string;
  authorized?: AuthorizedUpload;
  uploaded: boolean;
};

export async function uploadPhoto(
  item: UploadItem,
  publicId: string,
  token: string,
  signal: AbortSignal,
  update: (changes: Partial<UploadItem>) => void,
) {
  let authorized = item.authorized;
  let uploaded = item.uploaded;
  try {
    update({
      state: uploaded ? "checking" : "uploading",
      error: "",
      percent: uploaded ? 100 : 0,
    });
    if (!authorized) {
      authorized = await authorizeUpload(publicId, token, item.file, signal);
      update({ authorized });
    } else if (!uploaded) {
      authorized = await renewUpload(publicId, token, authorized.id, signal);
      update({ authorized });
    }
    if (!uploaded) {
      await putPhoto(
        authorized,
        item.file,
        (percent) => update({ percent }),
        signal,
      );
      uploaded = true;
      update({ uploaded: true, state: "checking", percent: 100 });
    }
    const result = await completeUpload(publicId, token, authorized.id, signal);
    if (result.state !== "pending")
      throw new Error("We couldn’t confirm this photo. Please try again.");
    update({ state: "pending", error: "" });
  } catch (error) {
    if (signal.aborted) return;
    // A retry renews this authorization without reserving another photo slot.
    // A completed PUT is retained, so retrying confirmation never uploads it twice.
    update({
      state: "failed",
      error: apiMessage(error),
      uploaded,
      authorized,
    });
  }
}
