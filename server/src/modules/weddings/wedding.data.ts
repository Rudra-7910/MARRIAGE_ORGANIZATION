import type { WeddingDocument, FamilyDocument } from "./wedding.models.js";
import { roleFor } from "./wedding.models.js";

type WeddingFunction = NonNullable<
  WeddingDocument["planning"]
>["functions"][number];

export function guestFunctionDetails(item: WeddingFunction) {
  return {
    id: item._id.toString(),
    name: item.name,
    startsAt: item.startsAt,
    endsAt: item.endsAt,
    venue: item.venue,
    address: item.address,
    city: item.city,
  };
}

// This is the deliberate guest-safe projection, also used by the organizer UI.
// No membership IDs, account email, family ownership or financial data is public.
export function details(wedding: WeddingDocument) {
  return {
    publicId: wedding.publicId,
    brideName: wedding.brideName,
    groomName: wedding.groomName,
    date: wedding.date,
    startTime: wedding.startTime,
    endTime: wedding.endTime,
    venue: wedding.venue,
    address: wedding.address,
    city: wedding.city,
    googlePlaceId: wedding.googlePlaceId,
    latitude: wedding.latitude,
    longitude: wedding.longitude,
    contactRole: wedding.contactRole,
    phone: wedding.phone,
    welcome: wedding.welcome,
    youtube: wedding.youtube,
  };
}
// Format a consistent response without making hidden database calls.
export function workspaceData(
  wedding: WeddingDocument | null,
  family: FamilyDocument | null,
  userId: string,
) {
  return {
    family: family
      ? { id: family.id, name: family.name, side: family.side }
      : null,
    wedding: wedding
      ? {
          ...details(wedding),
          version: wedding.__v,
          updatedAt: wedding.updatedAt.toISOString(),
        }
      : null,
    role: wedding ? roleFor(wedding, userId) : null,
  };
}
