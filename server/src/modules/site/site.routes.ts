import { Router } from "express";
import { registerPublicSiteRoutes } from "./site.public.js";
import { registerAnnouncementRoutes } from "./site.announcements.js";
import { registerGuestAccessRoutes } from "./site.guest-access.js";

export function createSiteRouter() {
  const router = Router();
  registerPublicSiteRoutes(router);
  registerAnnouncementRoutes(router);
  registerGuestAccessRoutes(router);
  return router;
}
