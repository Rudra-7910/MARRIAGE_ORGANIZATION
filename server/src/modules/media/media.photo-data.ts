import type { PhotoDocument } from "./media.models.js";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { storage, storageConfigured } from "../../config/storage.js";

export async function photoData(photo: PhotoDocument, preview: boolean) {
  let url: string | undefined;
  if (
    preview &&
    storageConfigured &&
    photo.bytes > 0 &&
    ["pending", "approved"].includes(photo.state)
  ) {
    url = await getSignedUrl(
      storage,
      new GetObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: photo.reviewKey,
      }),
      { expiresIn: 60 },
    );
  }
  return {
    id: photo.id,
    name: photo.name,
    state: photo.state,
    bytes: photo.bytes,
    width: photo.width,
    height: photo.height,
    createdAt: photo.createdAt.toISOString(),
    version: photo.__v,
    url,
  };
}
