import { Router } from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  storage,
  storageConfigured,
  requireStorage,
} from "../../config/storage.js";
import { httpError } from "../../middleware/error-handler.js";
import { UploadGrant, Photo } from "./media.models.js";
import { id, maxPhotoBytes, uploadInput } from "./media.inputs.js";
import { uploadGrant } from "./media.upload-grants.js";
import { registerCompleteUploadRoute } from "./media.complete-upload.js";

function signPhotoUpload(key: string, type: string, bytes: number) {
  return getSignedUrl(
    storage,
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET,
      Key: key,
      ContentType: type,
      ContentLength: bytes,
    }),
    { expiresIn: 90 },
  );
}

export function registerUploadRoutes(router: Router) {
  const uploadLimit = rateLimit({
    windowMs: 60000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  router.use("/uploads", uploadLimit);
  router.post("/uploads/info", async (req, res) => {
    const { grant, wedding } = await uploadGrant(
      uploadInput.strict().parse(req.body),
    );
    res.json({
      data: {
        brideName: wedding.brideName,
        groomName: wedding.groomName,
        expiresAt: grant.expiresAt,
        remaining: Math.max(0, grant.limit - grant.used),
        maxBytes: maxPhotoBytes,
        configured: storageConfigured,
      },
    });
  });
  router.post("/uploads/authorize", async (req, res) => {
    requireStorage();
    const values = uploadInput
      .extend({
        name: z.string().trim().min(1).max(150),
        type: z.enum(["image/jpeg", "image/png", "image/webp"]),
        size: z.number().int().min(1).max(maxPhotoBytes),
      })
      .strict()
      .parse(req.body);
    const { grant, wedding } = await uploadGrant(values);
    const photoId = new mongoose.Types.ObjectId();
    const stagingKey =
      "staging/" + wedding.id + "/" + photoId + "/" + randomUUID();
    const reviewKey = "review/" + wedding.id + "/" + photoId + ".webp";
    const signed = await signPhotoUpload(stagingKey, values.type, values.size);
    await mongoose.connection.transaction(async (session) => {
      const reserved = await UploadGrant.updateOne(
        {
          _id: grant._id,
          revoked: false,
          expiresAt: { $gt: new Date() },
          $expr: { $lt: ["$used", "$limit"] },
        },
        { $inc: { used: 1, __v: 1 } },
        { session },
      );
      if (!reserved.matchedCount)
        throw httpError(
          409,
          "UPLOAD_LIMIT",
          "This link has no upload slots left, or is no longer active.",
        );
      await Photo.create(
        [
          {
            _id: photoId,
            wedding: wedding._id,
            grant: grant._id,
            name: values.name,
            type: values.type,
            expectedBytes: values.size,
            stagingKey,
            reviewKey,
          },
        ],
        { session },
      );
    });
    res.status(201).json({
      data: {
        id: photoId.toString(),
        uploadUrl: signed,
        headers: { "Content-Type": values.type },
      },
    });
  });
  router.post("/uploads/:id/authorize", async (req, res) => {
    requireStorage();
    const { grant } = await uploadGrant(uploadInput.strict().parse(req.body));
    const photo = await Photo.findOne({
      _id: id.parse(req.params.id),
      grant: grant._id,
      state: "uploading",
    }).select("+stagingKey");
    if (!photo)
      throw httpError(
        409,
        "PHOTO_BUSY",
        "This upload is already being processed. Refresh its status.",
      );
    const uploadUrl = await signPhotoUpload(
      photo.stagingKey,
      photo.type,
      photo.expectedBytes,
    );
    res.json({
      data: {
        id: photo.id,
        uploadUrl,
        headers: { "Content-Type": photo.type },
      },
    });
  });
  registerCompleteUploadRoute(router);
}
