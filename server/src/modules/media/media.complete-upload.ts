import { Router } from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { storage, requireStorage, deleteMedia } from "../../config/storage.js";
import { httpError } from "../../middleware/error-handler.js";
import { UploadGrant, Photo } from "./media.models.js";
import { id, maxPhotoBytes, uploadInput } from "./media.inputs.js";
import { uploadGrant } from "./media.upload-grants.js";
import { processPhoto } from "./media.process-photo.js";

let activeVerifications = 0;

export function registerCompleteUploadRoute(router: Router) {
  router.post("/uploads/:id/complete", async (req, res) => {
    requireStorage();
    const photoId = id.parse(req.params.id);
    const { grant } = await uploadGrant(uploadInput.strict().parse(req.body));
    const existing = await Photo.findOne({
      _id: photoId,
      grant: grant._id,
    }).select("+reviewKey");
    if (!existing)
      throw httpError(404, "NOT_FOUND", "Upload not found for this link.");
    if (existing.state === "pending" || existing.state === "approved") {
      res.json({ data: { state: "pending" } });
      return;
    }
    // Bound CPU and memory on the single V1 server; callers can retry explicitly.
    if (activeVerifications >= 2)
      throw httpError(
        503,
        "PHOTO_BUSY",
        "Photos are being processed. Please retry in a moment.",
      );
    const leaseId = randomUUID();
    const photo = await Photo.findOneAndUpdate(
      {
        _id: photoId,
        grant: grant._id,
        __v: existing.__v,
        attempts: { $lt: 8 },
        $or: [
          { state: "uploading" },
          { state: "verifying", leaseUntil: { $lte: new Date() } },
        ],
      },
      {
        $set: {
          state: "verifying",
          leaseId,
          leaseUntil: new Date(Date.now() + 300000),
          reviewKey:
            "review/" +
            existing.wedding +
            "/" +
            photoId +
            "/" +
            leaseId +
            ".webp",
        },
        $push: { abandonedKeys: existing.reviewKey },
        $inc: { __v: 1, attempts: 1 },
      },
      { returnDocument: "after" },
    ).select("+stagingKey +reviewKey +abandonedKeys");
    if (!photo)
      throw httpError(
        409,
        "PHOTO_BUSY",
        "This photo is being processed or was already rejected.",
      );
    activeVerifications++;
    try {
      const head = await storage.send(
        new HeadObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: photo.stagingKey,
        }),
      );
      if (
        !head.ContentLength ||
        head.ContentLength > maxPhotoBytes ||
        head.ContentLength !== photo.expectedBytes
      )
        throw httpError(
          422,
          "INVALID_PHOTO",
          "The uploaded image size did not match. Choose the file again.",
        );
      const object = await storage.send(
        new GetObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: photo.stagingKey,
          Range: "bytes=0-" + maxPhotoBytes,
        }),
      );
      const input = Buffer.from(await object.Body!.transformToByteArray());
      if (input.length !== photo.expectedBytes || input.length > maxPhotoBytes)
        throw httpError(
          422,
          "INVALID_PHOTO",
          "Choose a JPEG, PNG or WebP image up to 10 MB.",
        );
      const output = await processPhoto(input, photo.type);
      await storage.send(
        new PutObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: photo.reviewKey,
          Body: output.data,
          ContentType: "image/webp",
          ContentLength: output.data.length,
        }),
      );
      await mongoose.connection.transaction(async (session) => {
        // A write to the grant makes revocation race with completion safely.
        const active = await UploadGrant.updateOne(
          { _id: grant._id, revoked: false, expiresAt: { $gt: new Date() } },
          { $inc: { __v: 1 } },
          { session },
        );
        if (!active.matchedCount)
          throw httpError(
            409,
            "UPLOAD_LINK_UNAVAILABLE",
            "This upload link is no longer active.",
          );
        const completed = await Photo.updateOne(
          { _id: photo._id, state: "verifying", leaseId },
          {
            $set: {
              state: "pending",
              bytes: output.data.length,
              width: output.info.width,
              height: output.info.height,
              leaseUntil: null,
              cleanupPending: true,
            },
            $inc: { __v: 1 },
          },
          { session },
        );
        if (!completed.matchedCount)
          throw httpError(
            409,
            "PHOTO_CONFLICT",
            "This upload changed. Refresh its status.",
          );
      });
      try {
        await deleteMedia([photo.stagingKey, ...photo.abandonedKeys]);
        await Photo.updateOne(
          { _id: photo._id },
          { $set: { cleanupPending: false } },
        );
      } catch {
        /* Cleanup is retryable with the maintenance command; the image stays private. */
      }
      res.locals.weddingId = photo.wedding.toString();
      res.json({ data: { state: "pending" } });
    } catch (error) {
      const invalid = (error as { status?: number }).status === 422;
      await Photo.updateOne(
        { _id: photo._id, state: "verifying", leaseId },
        {
          $set: {
            state: invalid ? "rejected" : "uploading",
            leaseUntil: null,
            cleanupPending: invalid,
          },
          $inc: { __v: 1 },
        },
      );
      if (invalid)
        throw httpError(
          422,
          "INVALID_PHOTO",
          "This file could not be read as a supported photo. Choose another JPEG, PNG or WebP.",
        );
      if (typeof (error as { status?: number }).status === "number")
        throw error;
      throw httpError(
        503,
        "PHOTO_RETRY",
        "Could not finish processing this photo. Please retry in a moment.",
      );
    } finally {
      activeVerifications--;
    }
  });
}
