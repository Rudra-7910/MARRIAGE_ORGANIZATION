import { httpError } from "../../middleware/error-handler.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Plan = NonNullable<WeddingDocument["planning"]>;

export function applyDepartmentTemplate(
  planning: Plan,
  actor: string,
  now: Date,
) {
  const templates = [
    {
      name: "Venue",
      tasks: [
        "Confirm the venue and entrance",
        "Check ceremony timings with the family",
      ],
    },
    {
      name: "Catering",
      tasks: [
        "Confirm menu and meal timings",
        "Share the family's guest estimate",
      ],
    },
    {
      name: "Photography",
      tasks: ["Confirm the photographer", "Share the function schedule"],
    },
    {
      name: "Decoration",
      tasks: [
        "Discuss flowers and mandap setup",
        "Confirm setup completion time",
      ],
    },
    {
      name: "Lighting",
      tasks: [
        "Confirm lighting and power arrangements",
        "Check the setup before the ceremony",
      ],
    },
  ];
  const missing = templates.filter(
    (item) =>
      !planning.departments.some(
        (existing) => existing.name.toLowerCase() === item.name.toLowerCase(),
      ),
  );
  if (planning.departments.length + missing.length > 40)
    throw httpError(
      409,
      "LIMIT_REACHED",
      "Not enough room for the starter departments.",
    );
  for (const item of missing)
    planning.departments.push({
      name: item.name,
      checklist: item.tasks.map((title) => ({ title })),
      updates: [
        { actor, at: now, message: "Added from the wedding checklist" },
      ],
    });
}
