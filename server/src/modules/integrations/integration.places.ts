import type { RequestHandler, Router } from "express";
import { z } from "zod";
import { PlacesClient } from "@googlemaps/places";
import { httpError } from "../../middleware/error-handler.js";
import { createSessionMiddleware } from "../auth/auth.session.js";
import { requireUser } from "../../middleware/wedding-access.js";

let places: PlacesClient | undefined;

export function registerPlacesRoute(router: Router, limit: RequestHandler) {
  router.get(
    "/integrations/places",
    createSessionMiddleware(),
    requireUser,
    limit,
    async (req, res) => {
      const { search } = z
        .object({ search: z.string().trim().min(3).max(100) })
        .strict()
        .parse(req.query);
      if (!process.env.GOOGLE_PLACES_API_KEY)
        throw httpError(
          503,
          "PLACES_UNAVAILABLE",
          "Place search is not configured yet. You can enter the address and coordinates manually.",
        );
      try {
        if (!places) {
          places = new PlacesClient({
            apiKey: process.env.GOOGLE_PLACES_API_KEY,
          });
        }
        const [response] = await places.searchText(
          {
            textQuery: search,
            regionCode: "IN",
            languageCode: "en",
            maxResultCount: 5,
          },
          {
            timeout: 10000,
            otherArgs: {
              headers: {
                "X-Goog-FieldMask":
                  "places.id,places.displayName,places.formattedAddress,places.location",
              },
            },
          },
        );
        const results = (response.places || [])
          .filter(
            (place) =>
              place.location?.latitude != null &&
              place.location?.longitude != null,
          )
          .map((place) => ({
            id: place.id,
            name: place.displayName?.text || "",
            address: place.formattedAddress || "",
            latitude: place.location!.latitude,
            longitude: place.location!.longitude,
          }));
        res.json({ data: results });
      } catch {
        throw httpError(
          502,
          "PLACES_FAILED",
          "Place search is temporarily unavailable. Enter the address manually or try again.",
        );
      }
    },
  );
}
