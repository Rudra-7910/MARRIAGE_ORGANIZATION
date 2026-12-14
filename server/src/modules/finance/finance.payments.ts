import { httpError } from "../../middleware/error-handler.js";
import type { FinanceCommand } from "./finance.inputs.js";
import type { WeddingDocument } from "../weddings/wedding.models.js";
type Finance = NonNullable<WeddingDocument["finance"]>;
type Actor = { userId: string; name: string };
type Expense = Finance["expenses"][number];

export function changePayments(
  expense: Expense,
  command: FinanceCommand,
  actor: Actor,
  now: Date,
  requestHash: string,
) {
  switch (command.action) {
    case "recordPayment":
      if (expense.payments.length >= 100)
        throw httpError(
          409,
          "LIMIT_REACHED",
          "An expense can have up to 100 payment records, including voided ones.",
        );
      if (
        command.paidOn >
        now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
      )
        throw httpError(
          422,
          "FUTURE_PAYMENT",
          "Use today’s date or an earlier date for a payment already made.",
        );
      expense.payments.push({
        amountPaise: command.amountPaise,
        paidOn: command.paidOn,
        note: command.note,
        recordedBy: actor,
        recordedAt: now,
        recordedVersion: command.version + 1,
        idempotencyKey: command.idempotencyKey,
        requestHash,
      });
      expense.updatedAt = now;
      break;
    case "voidPayment": {
      const payment = expense.payments.id(command.paymentId);
      if (!payment)
        throw httpError(404, "NOT_FOUND", "Payment not found in this expense.");
      if (payment.voidedAt)
        throw httpError(
          409,
          "PAYMENT_VOIDED",
          "This payment record is already voided.",
        );
      payment.set({
        voidedAt: now,
        voidedBy: actor.name,
        voidedById: actor.userId,
        voidReason: command.reason,
      });
      expense.updatedAt = now;
      break;
    }
  }
}
