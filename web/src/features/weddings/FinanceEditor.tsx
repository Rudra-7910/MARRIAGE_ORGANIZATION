import { useState } from "react";
import { useForm } from "react-hook-form";
import { apiMessage } from "../../lib/api";
import { inr, rupeesToPaise } from "../../lib/finance";
import type {
  Expense,
  ExpensePayment,
  Finance,
  FinanceChange,
} from "../../lib/finance";
import { PlanningDialog } from "./PlanningDialog";

export type Editor =
  | { kind: "budget"; version: number }
  | { kind: "expense"; version: number; expense?: Expense }
  | {
      kind: "payment";
      version: number;
      expense: Expense;
      idempotencyKey: string;
    }
  | { kind: "voidExpense"; version: number; expense: Expense }
  | {
      kind: "voidPayment";
      version: number;
      expense: Expense;
      payment: ExpensePayment;
    };

type EditorValues = {
  budget: string;
  title: string;
  departmentId: string;
  agreed: string;
  notes: string;
  amount: string;
  paidOn: string;
  note: string;
  reason: string;
};
export function FinanceEditor({
  editor,
  finance,
  saving,
  error,
  canCorrect,
  onSave,
  onClose,
  onReload,
}: {
  editor: Editor;
  finance: Finance;
  saving: boolean;
  error: string;
  canCorrect: boolean;
  onSave: (change: FinanceChange) => void;
  onClose: () => void;
  onReload: () => void;
}) {
  const expense = "expense" in editor ? editor.expense : undefined;
  const [submittedPayment, setSubmittedPayment] =
    useState<FinanceChange | null>(null);
  const [inputError, setInputError] = useState("");
  const { register, handleSubmit } = useForm<EditorValues>({
    defaultValues: {
      budget:
        finance.budgetPaise === null ? "" : String(finance.budgetPaise / 100),
      title: expense?.title || "",
      departmentId: finance.departments.some(
        (item) => item.id === expense?.departmentId,
      )
        ? expense!.departmentId!
        : "",
      agreed: String((expense?.agreedPaise || 0) / 100),
      notes: expense?.notes || "",
      amount: "",
      paidOn: new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      }),
      note: "",
      reason: "",
    },
  });
  let title = "Void expense";
  if (editor.kind === "budget") title = "Wedding budget";
  else if (editor.kind === "expense")
    title = expense ? "Edit expense" : "Add expense";
  else if (editor.kind === "payment") title = "Record a payment already made";
  else if (editor.kind === "voidPayment")
    title = "Void an incorrect payment record";
  const frozenPayment = canCorrect ? null : submittedPayment;
  return (
    <PlanningDialog title={title} onClose={onClose}>
      <form
        className="plan-form finance-form"
        onSubmit={handleSubmit((values) => {
          setInputError("");
          try {
            let command: FinanceChange;
            if (editor.kind === "budget")
              command = {
                action: "setBudget",
                budgetPaise: values.budget.trim()
                  ? rupeesToPaise(values.budget)
                  : null,
              };
            else if (editor.kind === "expense") {
              const entry = {
                title: values.title,
                departmentId: values.departmentId || null,
                agreedPaise: rupeesToPaise(values.agreed),
                notes: values.notes,
              };
              command = editor.expense
                ? {
                    action: "editExpense",
                    expenseId: editor.expense.id,
                    values: entry,
                  }
                : { action: "addExpense", values: entry };
            } else if (editor.kind === "payment") {
              command = frozenPayment || {
                action: "recordPayment",
                expenseId: editor.expense.id,
                idempotencyKey: editor.idempotencyKey,
                amountPaise: rupeesToPaise(values.amount),
                paidOn: values.paidOn,
                note: values.note,
              };
              setSubmittedPayment(command);
            } else if (editor.kind === "voidPayment")
              command = {
                action: "voidPayment",
                expenseId: editor.expense.id,
                paymentId: editor.payment.paymentId,
                reason: values.reason,
              };
            else
              command = {
                action: "voidExpense",
                expenseId: editor.expense.id,
                reason: values.reason,
              };
            onSave(command);
          } catch (caught) {
            setInputError(apiMessage(caught));
          }
        })}
      >
        <fieldset disabled={saving || Boolean(frozenPayment)}>
          {editor.kind === "budget" && (
            <>
              <p className="ws-help">
                Optional overall budget. Leave blank to remove it; existing
                expenses and payment history stay saved.
              </p>
              <label>
                Wedding budget (₹)
                <input
                  type="number"
                  min="0"
                  max="1000000000"
                  step="0.01"
                  {...register("budget")}
                />
              </label>
            </>
          )}
          {editor.kind === "expense" && (
            <>
              <label>
                Service or expense name
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Catering"
                  {...register("title")}
                />
              </label>
              <label>
                Linked department (optional)
                <select {...register("departmentId")}>
                  <option value="">Separate expense</option>
                  {finance.departments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Agreed cost (₹)
                <input
                  required
                  type="number"
                  min="0"
                  max="1000000000"
                  step="0.01"
                  {...register("agreed")}
                />
              </label>
              <label>
                Notes (optional)
                <textarea maxLength={1000} {...register("notes")} />
              </label>
            </>
          )}
          {editor.kind === "payment" && (
            <>
              <p className="ws-help">
                For {editor.expense.title}. Record a payment you made outside
                this app; this action does not send money.
              </p>
              <label>
                Amount paid (₹)
                <input
                  required
                  type="number"
                  min="0.01"
                  max="1000000000"
                  step="0.01"
                  {...register("amount")}
                />
              </label>
              <label>
                Payment date
                <input
                  required
                  type="date"
                  max={new Date().toLocaleDateString("en-CA", {
                    timeZone: "Asia/Kolkata",
                  })}
                  {...register("paidOn")}
                />
              </label>
              <label>
                Reference or note (optional)
                <textarea maxLength={200} {...register("note")} />
              </label>
            </>
          )}
          {(editor.kind === "voidPayment" || editor.kind === "voidExpense") && (
            <>
              <p className="finance-void-note">
                {editor.kind === "voidPayment"
                  ? inr(editor.payment.amountPaise) +
                    " for " +
                    editor.expense.title
                  : editor.expense.title}{" "}
                stays in your history with this reason. This does not reverse
                any money.
              </p>
              <label>
                Reason for voiding
                <input
                  required
                  minLength={3}
                  maxLength={200}
                  {...register("reason")}
                />
              </label>
            </>
          )}
        </fieldset>
        {(error || inputError) && (
          <div className="ws-form-error" role="alert">
            <p>{inputError || error}</p>
            {error && (
              <button className="ws-text-link" type="button" onClick={onReload}>
                Discard draft & reload
              </button>
            )}
          </div>
        )}
        {frozenPayment && error && (
          <p className="ws-help">
            Retry keeps the same payment details and request key. Review the
            payment history before starting another record.
          </p>
        )}
        <div className="finance-form-actions">
          <button
            type="button"
            className="ws-button"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="ws-button ws-primary" disabled={saving}>
            {saving
              ? "Saving…"
              : editor.kind === "payment"
                ? frozenPayment
                  ? "Retry same payment record"
                  : "Record payment"
                : editor.kind === "voidPayment" || editor.kind === "voidExpense"
                  ? "Confirm void"
                  : "Save changes"}
          </button>
        </div>
      </form>
    </PlanningDialog>
  );
}
