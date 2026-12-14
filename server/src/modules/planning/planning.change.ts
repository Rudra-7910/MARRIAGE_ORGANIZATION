import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding, canOrganize, roleFor } from "../weddings/wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";
import { hasScheduleConflict } from "./planning.schema.js";
import { commandInput } from "./planning.inputs.js";
import { planningData } from "./planning.data.js";
import { changeFunctions } from "./planning.functions.js";
import { changeDepartments } from "./planning.departments.js";
import { applyDepartmentTemplate } from "./planning.template.js";
import { changeDepartmentWork } from "./planning.work.js";

export function registerPlanningChanges(router: Router) {
  // One typed command per request; one atomic write for membership + plan version.
  router.patch("/", checkCsrf, async (req, res) => {
    const command = commandInput.parse(req.body);
    const wedding = res.locals.wedding as WeddingDocument;
    const planning = wedding.planning!;
    const userId = req.session.userId!;
    const role = roleFor(wedding, userId);
    const organizer = canOrganize(role);
    if (planning.version !== command.version)
      throw httpError(
        409,
        "PLANNING_CONFLICT",
        "The plan changed. Reload the latest plan before saving.",
      );

    const workActions = [
      "updateWork",
      "addChecklistItem",
      "updateChecklistItem",
      "removeChecklistItem",
      "raiseAttention",
      "resolveAttention",
    ];
    const department =
      "id" in command ? planning.departments.id(command.id) : null;
    if (workActions.includes(command.action)) {
      if (!department)
        throw httpError(
          404,
          "NOT_FOUND",
          "Department not found in your wedding.",
        );
      if (
        !organizer &&
        !department.memberIds.some((member) => member.toString() === userId)
      )
        throw httpError(
          403,
          "FORBIDDEN",
          "You can update only your assigned department.",
        );
      if (
        (command.action === "resolveAttention" ||
          command.action === "removeChecklistItem") &&
        !organizer
      )
        throw httpError(
          403,
          "FORBIDDEN",
          "Only organizers can resolve flags or remove checklist items.",
        );
    } else if (!organizer) {
      throw httpError(
        403,
        "FORBIDDEN",
        "Only organizers can manage wedding plans and department access.",
      );
    }

    if (
      command.action === "addDepartment" ||
      command.action === "editDepartment"
    ) {
      const members = new Set(
        wedding.members.map((member) => member.userId.toString()),
      );
      if (
        command.values.memberIds.some((member) => !members.has(member)) ||
        new Set(command.values.memberIds).size !==
          command.values.memberIds.length
      )
        throw httpError(
          422,
          "INVALID_INPUT",
          "Assign only unique members of this wedding.",
        );
    }

    const now = new Date();
    const actor = res.locals.actor as string;
    switch (command.action) {
      case "addFunction":
      case "editFunction":
      case "removeFunction":
        changeFunctions(planning, command);
        break;
      case "addDepartment":
      case "editDepartment":
      case "removeDepartment":
        changeDepartments(planning, command, actor, now);
        break;
      case "applyTemplate":
        applyDepartmentTemplate(planning, actor, now);
        break;
      case "updateSettings":
        planning.staleAfterDays = command.staleAfterDays;
        break;
      case "updateWork":
      case "addChecklistItem":
      case "updateChecklistItem":
      case "removeChecklistItem":
      case "raiseAttention":
      case "resolveAttention":
        changeDepartmentWork(department!, command, organizer, actor, now);
        break;
    }
    if (hasScheduleConflict(wedding, planning.functions))
      throw httpError(
        422,
        "FUNCTION_OVERLAP",
        "This timing overlaps another function or the main wedding. Choose a different time.",
      );
    for (const item of planning.departments) {
      if (item.updates.length > 30)
        item.updates.splice(0, item.updates.length - 30);
    }
    planning.version = command.version + 1;
    const versionFilter =
      command.version === 0
        ? {
            $or: [
              { "planning.version": 0 },
              { "planning.version": { $exists: false } },
            ],
          }
        : { "planning.version": command.version };
    const updated = await Wedding.findOneAndUpdate(
      {
        _id: wedding._id,
        __v: wedding.__v,
        ...versionFilter,
        members: {
          $elemMatch: {
            userId,
            role: wedding.members.find(
              (member) => member.userId.toString() === userId,
            )!.role,
          },
        },
      },
      { $set: { planning: wedding.toObject().planning } },
      { returnDocument: "after", runValidators: true },
    );
    if (!updated)
      throw httpError(
        409,
        "PLANNING_CONFLICT",
        "The plan or your access changed. Reload before saving.",
      );
    res.json({ data: planningData(updated, userId) });
  });
}
