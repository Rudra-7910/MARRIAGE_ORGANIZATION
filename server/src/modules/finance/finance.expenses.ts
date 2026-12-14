import { httpError } from "../../middleware/error-handler.js";
import type { FinanceCommand } from "./finance.inputs.js";
import { expenseSnapshot } from "./finance.data.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Finance = NonNullable<WeddingDocument["finance"]>;
type Actor = { userId: string; name: string };

export function changeExpenses(
  finance: Finance,
  command: FinanceCommand,
  actor: Actor,
  now: Date,
) {
  const expense =
    "expenseId" in command ? finance.expenses.id(command.expenseId) : null;
  switch (command.action) {
    case "setBudget":
      finance.audit.push({
        action: "Budget updated",
        actor,
        at: now,
        before: { budgetPaise: finance.budgetPaise },
        after: { budgetPaise: command.budgetPaise },
      });
      finance.budgetPaise = command.budgetPaise;
      break;
    case "addExpense": {
      if (finance.expenses.length >= 200)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "A wedding can have up to 200 expense entries, including voided ones.",
        );
      finance.expenses.push({
        ...command.values,
        createdAt: now,
        updatedAt: now,
      });
      const added = finance.expenses[finance.expenses.length - 1]!;
      finance.audit.push({
        action: "Expense added",
        expenseId: added._id,
        actor,
        at: now,
        after: expenseSnapshot(added),
      });
      break;
    }
    case "editExpense": {
      const before = expenseSnapshot(expense!);
      expense!.set({ ...command.values, updatedAt: now });
      finance.audit.push({
        action: "Expense updated",
        expenseId: expense!._id,
        actor,
        at: now,
        before,
        after: expenseSnapshot(expense!),
      });
      break;
    }
    case "voidExpense":
      if (expense!.payments.some((payment) => !payment.voidedAt))
        throw httpError(
          409,
          "PAYMENTS_EXIST",
          "This expense has recorded payments. Keep it in your tracker; only incorrect payment records should be voided.",
        );
      expense!.set({
        voidedAt: now,
        voidedBy: actor.name,
        voidedById: actor.userId,
        voidReason: command.reason,
        updatedAt: now,
      });
      finance.audit.push({
        action: "Expense voided",
        expenseId: expense!._id,
        actor,
        at: now,
        before: expenseSnapshot(expense!),
        reason: command.reason,
      });
      break;
  }
}
