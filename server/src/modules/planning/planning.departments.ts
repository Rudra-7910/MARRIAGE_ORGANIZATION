import { httpError } from "../../middleware/error-handler.js";
import type { PlanningCommand } from "./planning.inputs.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Plan = NonNullable<WeddingDocument["planning"]>;

export function changeDepartments(
  planning: Plan,
  command: PlanningCommand,
  actor: string,
  now: Date,
) {
  const department =
    "id" in command ? planning.departments.id(command.id) : null;
  switch (command.action) {
    case "addDepartment":
      if (planning.departments.length >= 40)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "A wedding can have up to 40 departments.",
        );
      planning.departments.push({
        ...command.values,
        updates: [{ actor, at: now, message: "Department added" }],
      });
      break;
    case "editDepartment": {
      if (!department)
        throw httpError(
          404,
          "NOT_FOUND",
          "Department not found in your wedding.",
        );
      department.set(command.values);
      department.updates.push({
        actor,
        at: now,
        message: "Department details updated",
      });
      break;
    }
    case "removeDepartment":
      if (!department)
        throw httpError(
          404,
          "NOT_FOUND",
          "Department not found in your wedding.",
        );
      department.deleteOne();
      break;
  }
}
