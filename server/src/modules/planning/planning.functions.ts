import { httpError } from "../../middleware/error-handler.js";
import type { PlanningCommand } from "./planning.inputs.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Plan = NonNullable<WeddingDocument["planning"]>;

export function changeFunctions(planning: Plan, command: PlanningCommand) {
  switch (command.action) {
    case "addFunction":
      if (planning.functions.length >= 50)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "A wedding can have up to 50 additional functions.",
        );
      planning.functions.push(command.values);
      break;
    case "editFunction": {
      const item = planning.functions.id(command.id);
      if (!item)
        throw httpError(
          404,
          "NOT_FOUND",
          "Function not found in your wedding.",
        );
      item.set(command.values);
      break;
    }
    case "removeFunction": {
      const item = planning.functions.id(command.id);
      if (!item)
        throw httpError(
          404,
          "NOT_FOUND",
          "Function not found in your wedding.",
        );
      item.deleteOne();
      break;
    }
  }
}
