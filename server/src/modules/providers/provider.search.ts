import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import escapeStringRegexp from "escape-string-regexp";
import { Provider, providerCategories } from "./provider.models.js";
import type { ProviderFields } from "./provider.models.js";
import { pageInput } from "./provider.inputs.js";
import { providerData, ratingStages } from "./provider.data.js";
import type { Listing } from "./provider.data.js";

export function registerProviderSearch(router: Router) {
  router.get("/providers", async (req, res) => {
    const query = z
      .object({
        page: pageInput,
        search: z.string().trim().max(100).default(""),
        category: z.enum(["all", ...providerCategories]).default("all"),
        sort: z.enum(["rating", "newest"]).default("rating"),
        latitude: z.coerce.number().min(-90).max(90).optional(),
        longitude: z.coerce.number().min(-180).max(180).optional(),
      })
      .strict()
      .refine(
        (value) =>
          (value.latitude === undefined) === (value.longitude === undefined),
        "Provide both coordinates.",
      )
      .parse(req.query);
    const filter: mongoose.QueryFilter<ProviderFields> = {
      published: true,
      hidden: false,
    };
    if (query.category !== "all") filter.category = query.category;
    if (query.search) {
      const search = {
        $regex: escapeStringRegexp(query.search),
        $options: "i",
      };
      filter.$or = [
        { name: search },
        { city: search },
        { description: search },
      ];
    }
    const stages: mongoose.PipelineStage[] = [];
    if (query.latitude === undefined) {
      stages.push({ $match: filter });
    } else {
      stages.push(
        {
          $geoNear: {
            near: {
              type: "Point",
              coordinates: [query.longitude!, query.latitude],
            },
            distanceField: "distanceMeters",
            spherical: true,
            maxDistance: 1000000,
            query: filter,
          },
        },
        { $addFields: { distanceKm: { $divide: ["$distanceMeters", 1000] } } },
        { $match: { $expr: { $lte: ["$distanceKm", "$serviceRadiusKm"] } } },
      );
    }
    const [result] = await Provider.aggregate<{
      items: Listing[];
      count: { total: number }[];
    }>([
      ...stages,
      ...ratingStages,
      {
        $sort:
          query.sort === "newest"
            ? { createdAt: -1, _id: -1 }
            : { averageRating: -1, reviewCount: -1, createdAt: -1, _id: -1 },
      },
      {
        $facet: {
          count: [{ $count: "total" }],
          items: [{ $skip: (query.page - 1) * 12 }, { $limit: 12 }],
        },
      },
    ]);
    res.json({
      data: {
        providers: (result?.items || []).map(providerData),
        total: result?.count[0]?.total || 0,
        page: query.page,
        pageSize: 12,
      },
    });
  });
}
