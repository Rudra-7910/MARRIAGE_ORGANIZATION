import type { WeddingDocument } from "../weddings/wedding.models.js";
import { guestFunctionDetails } from "../weddings/wedding.data.js";

export function announcements(
  wedding: WeddingDocument,
  functionIds: string[] | null,
) {
  return (wedding.site?.announcements || [])
    .filter(
      (item) =>
        functionIds === null ||
        (item.published &&
          (item.scope === "public" ||
            item.functionIds.some((id) =>
              functionIds.includes(id.toString()),
            ))),
    )
    .map((item) => ({
      id: item._id.toString(),
      title: item.title,
      text: item.text,
      scope: item.scope,
      functionIds: item.functionIds.map(String),
      published: item.published,
      updatedAt: item.updatedAt.toISOString(),
    }));
}
export function invitedFunctions(wedding: WeddingDocument, ids: string[]) {
  return (wedding.planning?.functions || [])
    .filter((item) => ids.includes(item._id.toString()))
    .map(guestFunctionDetails)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
