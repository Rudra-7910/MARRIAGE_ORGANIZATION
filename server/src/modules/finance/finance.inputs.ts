import mongoose from "mongoose";
import { z } from "zod";
import { maxMoneyPaise } from "./finance.schema.js";

const id = z
  .string()
  .refine(mongoose.isObjectIdOrHexString, "Invalid record ID.");
const money = z.number().int().min(0).max(maxMoneyPaise);

//sbse phle validations krte h ,
const expenseInput = z
  .object({
    title: z.string().trim().min(2).max(120),
    departmentId: id.nullable(),
    agreedPaise: money,
    notes: z.string().trim().max(1000),
  })
  .strict();

//version number ki validation

const base = z.object({ version: z.number().int().min(0) });

export const commandInput = z.discriminatedUnion("action", [
  base
    .extend({ action: z.literal("setBudget"), budgetPaise: money.nullable() })
    .strict(),
  base
    .extend({ action: z.literal("addExpense"), values: expenseInput })
    .strict(),
  base
    .extend({
      action: z.literal("editExpense"),
      expenseId: id,
      values: expenseInput,
    })
    .strict(),
  base
    .extend({
      action: z.literal("voidExpense"),
      expenseId: id,
      reason: z.string().trim().min(3).max(200),
    })
    .strict(),
  base
    .extend({
      action: z.literal("recordPayment"),
      expenseId: id,
      idempotencyKey: z.uuid(),
      amountPaise: money.min(1),
      paidOn: z.iso.date(),
      note: z.string().trim().max(200),
    })
    .strict(),
  base
    .extend({
      action: z.literal("voidPayment"),
      expenseId: id,
      paymentId: id,
      reason: z.string().trim().min(3).max(200),
    })
    .strict(),
]);

export type FinanceCommand = z.infer<typeof commandInput>;
