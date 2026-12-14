import { Router } from "express";
import { createSessionMiddleware } from "../auth/auth.session.js";
import { requireUser } from "../../middleware/wedding-access.js";
import { Wedding, canOrganize, roleFor } from "../weddings/wedding.models.js";
import { httpError } from "../../middleware/error-handler.js";
import { financeData, financeSummary } from "./finance.data.js";
import { registerFinanceChanges } from "./finance.change.js";

export function createFinanceRouter() {
  const router = Router();
  router.use(createSessionMiddleware(), requireUser);
  router.use(async (req, res, next) => {
    const wedding = await Wedding.findOne({
      "members.userId": req.session.userId,
    }).select(
      req.path === "/summary"
        ? "createdBy members finance.version finance.budgetPaise finance.expenses.agreedPaise finance.expenses.voidedAt finance.expenses.payments.amountPaise finance.expenses.payments.voidedAt"
        : "+finance",
    );
    if (!wedding)
      throw httpError(
        409,
        "WEDDING_REQUIRED",
        "Create or join a wedding first.",
      );
    if (!canOrganize(roleFor(wedding, req.session.userId!)))
      throw httpError(
        403,
        "FORBIDDEN",
        "Only this wedding’s organizers can view or change expenses.",
      );
    res.locals.wedding = wedding;
    next();
  });
  router.get("/", (_req, res) => {
    res.json({ data: financeData(res.locals.wedding) });
  });
  router.get("/summary", (_req, res) => {
    res.json({ data: financeSummary(res.locals.wedding) });
  });
  registerFinanceChanges(router);
  return router;
}
