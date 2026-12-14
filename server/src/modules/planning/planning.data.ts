import type { WeddingDocument } from "../weddings/wedding.models.js";
import { canOrganize, roleFor } from "../weddings/wedding.models.js";

// Explicit allowlist: other departments expose progress, never private notes/history.
export function planningData(wedding: WeddingDocument, userId: string) {
  const planning = wedding.planning!;
  const organizer = canOrganize(roleFor(wedding, userId));
  const now = Date.now();
  return {
    version: planning.version,
    staleAfterDays: planning.staleAfterDays,
    canManage: organizer,
    functions: planning.functions
      .map((item) => ({
        id: item._id.toString(),
        name: item.name,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        venue: item.venue,
        address: item.address,
        city: item.city,
        guestVisible: item.guestVisible,
      }))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    departments: planning.departments.map((item) => {
      const canEdit =
        organizer ||
        item.memberIds.some((member) => member.toString() === userId);
      const reasons: string[] = [];
      if (item.flag?.reason && !item.flag.resolvedAt)
        reasons.push(
          canEdit ? item.flag.reason : "Organizer attention requested",
        );
      if (item.status !== "Done") {
        if (item.deadline && Date.parse(item.deadline + ":00+05:30") < now)
          reasons.push("Deadline has passed");
        if (
          now - item.lastProgressAt.getTime() >=
          planning.staleAfterDays * 86400000
        )
          reasons.push(
            "No progress update for " + planning.staleAfterDays + " days",
          );
      }
      const progress = {
        id: item._id.toString(),
        name: item.name,
        kind: item.kind,
        status: item.status,
        contactRole: item.contactRole,
        phone: item.phone,
        deadline: item.deadline,
        lastProgressAt: item.lastProgressAt.toISOString(),
        completed: item.checklist.filter((task) => task.status === "Done")
          .length,
        total: item.checklist.length,
        attentionReasons: reasons,
        hasManualFlag: Boolean(item.flag?.reason && !item.flag.resolvedAt),
        canEdit,
        canManage: organizer,
      };
      if (!canEdit) return progress;
      return {
        ...progress,
        notes: item.notes,
        memberIds: item.memberIds.map((member) => member.toString()),
        checklist: item.checklist.map((task) => ({
          id: task._id.toString(),
          title: task.title,
          status: task.status,
        })),
        updates: item.updates
          .map((update) => ({
            id: update._id.toString(),
            message: update.message,
            actor: update.actor,
            at: update.at.toISOString(),
            onBehalf: update.onBehalf,
          }))
          .reverse(),
      };
    }),
  };
}
