import { Router } from "express";
import { registerUploadRoutes } from "./media.uploads.js";
import { registerGalleryRoutes } from "./media.gallery.js";
import { registerStaffPhotoRoutes } from "./media.staff-photos.js";

export function createMediaRouter() {
  const router = Router();
  registerUploadRoutes(router);
  registerGalleryRoutes(router);
  registerStaffPhotoRoutes(router);
  return router;
}
