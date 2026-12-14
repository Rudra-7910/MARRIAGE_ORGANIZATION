import type { WeddingDocument } from "../weddings/wedding.models.js";
import { Router } from "express";
import mongoose from "mongoose";
import { createHash } from "node:crypto";
import { checkCsrf } from "../auth/auth.session.js";
import { Wedding, canOrganize, roleFor } from "../weddings/wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";
import { commandInput } from "./finance.inputs.js";
import { financeData, findRecordedPayment } from "./finance.data.js";
import { changeExpenses } from "./finance.expenses.js";
import { changePayments } from "./finance.payments.js";

export function registerFinanceChanges(router: Router) {
  router.patch("/", checkCsrf, async (req, res) => {
    const command = commandInput.parse(req.body);
    const wedding = res.locals.wedding as WeddingDocument;
    const finance = wedding.finance!;
    const userId = req.session.userId!;
    const actor = { userId, name: res.locals.user.name as string };
    const now = new Date();
    const expense =
      "expenseId" in command ? finance.expenses.id(command.expenseId) : null;
    let requestHash = "";
    if (command.action === "recordPayment") {
      requestHash = createHash("sha256")
        .update(
          JSON.stringify({
            expenseId: command.expenseId,
            amountPaise: command.amountPaise,
            paidOn: command.paidOn,
            note: command.note,
          }),
        )
        .digest("hex");
      const existing = findRecordedPayment(
        wedding,
        command.idempotencyKey,
        requestHash,
      );
      if (existing) {
        res.json({
          data: financeData(wedding),
          receipt: existing,
          replayed: true,
        });
        return;
      }
    }
    if (finance.version !== command.version)
      throw httpError(
        409,
        "FINANCE_CONFLICT",
        "Expenses changed. Reload the latest amounts before saving.",
      );
    if ("expenseId" in command && !expense)
      throw httpError(404, "NOT_FOUND", "Expense not found in this wedding.");
    if (expense?.voidedAt)
      throw httpError(
        409,
        "EXPENSE_VOIDED",
        "This expense was voided. Its history is read-only.",
      );
    if (command.action === "addExpense" || command.action === "editExpense") {
      if (
        command.values.departmentId &&
        !wedding.planning!.departments.id(command.values.departmentId)
      )
        throw httpError(
          422,
          "INVALID_DEPARTMENT",
          "Choose a department from this wedding, or leave it unlinked.",
        );
    }
    // Payment entries are their own immutable audit. Other edits retain before/after snapshots.
    if (
      !["recordPayment", "voidPayment"].includes(command.action) &&
      finance.audit.length >= 1000
    )
      throw httpError(
        409,
        "LIMIT_REACHED",
        "This wedding has reached its finance change-history limit.",
      );
    if (
      command.action === "recordPayment" ||
      command.action === "voidPayment"
    ) {
      changePayments(expense!, command, actor, now, requestHash);
    } else {
      changeExpenses(finance, command, actor, now);
    }
    finance.version = command.version + 1;
    // Leave room below MongoDB's document limit, including the existing wedding plan.
    if (
      mongoose.mongo.BSON.calculateObjectSize(wedding.toObject()) >
      12 * 1024 * 1024
    )
      throw httpError(
        409,
        "LIMIT_REACHED",
        "This wedding’s finance history is full. No records were changed.",
      );
    const versionFilter =
      command.version === 0
        ? {
            $or: [
              { "finance.version": 0 },
              { "finance.version": { $exists: false } },
            ],
          }
        : { "finance.version": command.version };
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
      { $set: { finance: wedding.toObject().finance } },
      { returnDocument: "after", runValidators: true },
    ).select("+finance");
    if (!updated) {
      // A concurrent retry with the same key succeeds without creating a second payment.
      if (command.action === "recordPayment") {
        const current = await Wedding.findOne({
          _id: wedding._id,
          "members.userId": userId,
        }).select("+finance");
        if (current && canOrganize(roleFor(current, userId))) {
          const existing = findRecordedPayment(
            current,
            command.idempotencyKey,
            requestHash,
          );
          if (existing) {
            res.json({
              data: financeData(current),
              receipt: existing,
              replayed: true,
            });
            return;
          }
        }
      }
      throw httpError(
        409,
        "FINANCE_CONFLICT",
        "Expenses or your access changed. Reload before saving.",
      );
    }
    let receipt = null;
    if (command.action === "recordPayment") {
      receipt = findRecordedPayment(
        updated,
        command.idempotencyKey,
        requestHash,
      );
    }
    res.json({
      data: financeData(updated),
      ...(receipt ? { receipt, replayed: false } : {}),
    });
  });
}
