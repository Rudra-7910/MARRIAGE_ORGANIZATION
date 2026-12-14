import type { WeddingDocument } from "../weddings/wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";

type Finance = NonNullable<WeddingDocument["finance"]>;
type Expense = Finance["expenses"][number];
type Payment = Expense["payments"][number];

function paidAmount(payments: Expense["payments"]) {
  let total = 0;
  for (const payment of payments) {
    if (!payment.voidedAt) total += payment.amountPaise;
  }
  return total;
}

function paymentReceipt(expenseId: string, payment: Payment) {
  // Immutable result of the original recording, even if that entry is later voided.
  return {
    expenseId,
    paymentId: payment._id.toString(),
    amountPaise: payment.amountPaise,
    paidOn: payment.paidOn,
    note: payment.note,
    recordedAt: payment.recordedAt.toISOString(),
    recordedBy: payment.recordedBy!.name,
    version: payment.recordedVersion,
  };
}

export function financeData(wedding: WeddingDocument) {
  const finance = wedding.finance!;
  const departments = wedding.planning!.departments.map((item) => ({
    id: item._id.toString(),
    name: item.name,
  }));
  const expenses = finance.expenses.map((expense) => {
    const paidPaise = paidAmount(expense.payments);
    return {
      id: expense._id.toString(),
      title: expense.title,
      departmentId: expense.departmentId?.toString() || null,
      agreedPaise: expense.agreedPaise,
      notes: expense.notes,
      paidPaise,
      pendingPaise: expense.voidedAt
        ? 0
        : Math.max(0, expense.agreedPaise - paidPaise),
      creditPaise: Math.max(0, paidPaise - expense.agreedPaise),
      createdAt: expense.createdAt.toISOString(),
      updatedAt: expense.updatedAt.toISOString(),
      voidedAt: expense.voidedAt?.toISOString() || null,
      voidedBy: expense.voidedBy,
      voidReason: expense.voidReason,
      payments: expense.payments
        .map((payment) => ({
          ...paymentReceipt(expense._id.toString(), payment),
          voidedAt: payment.voidedAt?.toISOString() || null,
          voidedBy: payment.voidedBy,
          voidReason: payment.voidReason,
        }))
        .reverse(),
    };
  });
  return {
    ...financeSummary(wedding),
    departments,
    expenses,
    audit: finance.audit
      .map((event) => ({
        id: event._id.toString(),
        action: event.action,
        expenseId: event.expenseId?.toString() || null,
        actor: event.actor!.name,
        at: event.at.toISOString(),
        before: event.toObject().before || null,
        after: event.toObject().after || null,
        reason: event.reason,
      }))
      .reverse(),
  };
}
// Both the overview and detailed ledger use these exact accounting rules.
export function financeSummary(wedding: WeddingDocument) {
  const finance = wedding.finance!;
  let agreedPaise = 0;
  let paidPaise = 0;
  let pendingPaise = 0;
  let creditPaise = 0;
  for (const expense of finance.expenses) {
    const paid = paidAmount(expense.payments);
    paidPaise += paid;
    if (expense.voidedAt) continue;
    agreedPaise += expense.agreedPaise;
    pendingPaise += Math.max(0, expense.agreedPaise - paid);
    creditPaise += Math.max(0, paid - expense.agreedPaise);
  }
  return {
    version: finance.version,
    currency: "INR" as const,
    budgetPaise: finance.budgetPaise ?? null,
    totals: {
      agreedPaise,
      paidPaise,
      pendingPaise,
      creditPaise,
      budgetRemainingPaise:
        finance.budgetPaise == null ? null : finance.budgetPaise - agreedPaise,
    },
  };
}
export function expenseSnapshot(expense: Expense) {
  return {
    title: expense.title,
    departmentId: expense.departmentId?.toString() || null,
    agreedPaise: expense.agreedPaise,
    notes: expense.notes,
  };
}

export function findRecordedPayment(
  wedding: WeddingDocument,
  idempotencyKey: string,
  requestHash: string,
) {
  for (const expense of wedding.finance!.expenses) {
    const payment = expense.payments.find(
      (entry) => entry.idempotencyKey === idempotencyKey,
    );
    if (!payment) continue;
    if (payment.requestHash !== requestHash)
      throw httpError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "This payment request key was already used for different details. Review the original entry first.",
      );
    return paymentReceipt(expense._id.toString(), payment);
  }
  return null;
}
