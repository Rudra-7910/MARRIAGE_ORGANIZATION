import { Router } from "express";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { storage, requireStorage } from "../../config/storage.js";
import { httpError } from "../../middleware/error-handler.js";
import { Wedding } from "../weddings/wedding.models.js";
import { Photo } from "./media.models.js";
import { id, pageInput } from "./media.inputs.js";

export function registerGalleryRoutes(router: Router) {
  router.get("/public/weddings/:publicId/photos", async (req, res) => {
    const page = pageInput.parse(req.query.page);
    const wedding = await Wedding.findOne({
      publicId: req.params.publicId,
    }).select("_id");
    if (!wedding)
      throw httpError(404, "NOT_FOUND", "Wedding website not found.");
    const filter = { wedding: wedding._id, state: "approved" as const };
    const [photos, total] = await Promise.all([
      Photo.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * 24)
        .limit(24),
      Photo.countDocuments(filter),
    ]);
    res.json({
      data: {
        page,
        total,
        pageSize: 24,
        photos: photos.map((photo) => ({
          id: photo.id,
          name: photo.name,
          width: photo.width,
          height: photo.height,
          url: "/api/v1/public/photos/" + photo.id + "/content",
          downloadUrl: "/api/v1/public/photos/" + photo.id + "/download",
        })),
      },
    });
  });
  router.get(
    ["/public/photos/:id/content", "/public/photos/:id/download"],
    async (req, res) => {
      requireStorage();
      const photo = await Photo.findOne({
        _id: id.parse(req.params.id),
        state: "approved",
      }).select("+reviewKey");
      if (!photo)
        throw httpError(404, "NOT_FOUND", "This photo is no longer published.");
      const download = req.path.endsWith("/download");
      const url = await getSignedUrl(
        storage,
        new GetObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: photo.reviewKey,
          ResponseContentDisposition:
            (download ? "attachment" : "inline") +
            '; filename="wedding-photo-' +
            photo.id +
            '.webp"',
          ResponseContentType: "image/webp",
        }),
        { expiresIn: 60 },
      );
      res.redirect(302, url);
    },
  );
}
