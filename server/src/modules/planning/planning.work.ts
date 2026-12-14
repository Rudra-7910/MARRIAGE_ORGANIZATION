import { httpError } from "../../middleware/error-handler.js";
import type { PlanningCommand } from "./planning.inputs.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Plan = NonNullable<WeddingDocument["planning"]>;
type Department = Plan["departments"][number];

export function changeDepartmentWork(
  department: Department,
  command: PlanningCommand,
  organizer: boolean,
  actor: string,
  now: Date,
) {
  switch (command.action) {
    case "updateWork":
      if (command.onBehalf && !organizer)
        throw httpError(
          403,
          "FORBIDDEN",
          "Only organizers can record an update on behalf of a vendor.",
        );
      if (department.status === command.status && !command.note)
        throw httpError(
          422,
          "INVALID_INPUT",
          "Change the status or add a progress note.",
        );
      department.status = command.status;
      department.lastProgressAt = now;
      department.updates.push({
        actor,
        at: now,
        onBehalf: command.onBehalf,
        message: command.note || "Status changed to " + command.status,
      });
      break;
    case "addChecklistItem":
      if (department.checklist.length >= 100)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "A department can have up to 100 checklist items.",
        );
      department.checklist.push({ title: command.title });
      department.updates.push({
        actor,
        at: now,
        message: "Checklist item added: " + command.title,
      });
      break;
    case "updateChecklistItem": {
      const item = department.checklist.id(command.itemId);
      if (!item) throw httpError(404, "NOT_FOUND", "Checklist item not found.");
      if (item.status === command.status)
        throw httpError(
          422,
          "INVALID_INPUT",
          "Choose a different work status.",
        );
      item.status = command.status;
      department.lastProgressAt = now;
      department.updates.push({
        actor,
        at: now,
        message: item.title + " — " + command.status,
      });
      break;
    }
    case "removeChecklistItem": {
      const item = department.checklist.id(command.itemId);
      if (!item) throw httpError(404, "NOT_FOUND", "Checklist item not found.");
      department.updates.push({
        actor,
        at: now,
        message: "Checklist item removed: " + item.title,
      });
      item.deleteOne();
      break;
    }
    case "raiseAttention":
      department.set("flag", {
        reason: command.reason,
        raisedBy: actor,
        raisedAt: now,
        resolvedBy: "",
        resolvedAt: null,
      });
      department.updates.push({
        actor,
        at: now,
        message: "Attention requested: " + command.reason,
      });
      break;
    case "resolveAttention":
      if (!department.flag?.reason || department.flag.resolvedAt)
        throw httpError(
          409,
          "FLAG_RESOLVED",
          "There is no open flag to resolve.",
        );
      department.flag.resolvedBy = actor;
      department.flag.resolvedAt = now;
      department.updates.push({
        actor,
        at: now,
        message: "Attention request resolved",
      });
      break;
  }
}
