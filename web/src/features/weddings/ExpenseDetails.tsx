import { inr } from "../../lib/finance";
import type { Expense, Finance } from "../../lib/finance";
import { PlanningDialog } from "./PlanningDialog";
import { planningTime } from "../../lib/planning";
import type { Editor } from "./FinanceEditor";

export function ExpenseDetails({
  finance,
  selected,
  openEditor,
  onClose,
}: {
  finance: Finance;
  selected: Expense;
  openEditor: (editor: Editor) => void;
  onClose: () => void;
}) {
  return (
    <PlanningDialog title={selected.title} wide onClose={onClose}>
      <div className="finance-detail">
        <div className="finance-detail-totals">
          <div>
            <span>Agreed</span>
            <strong>{inr(selected.agreedPaise)}</strong>
          </div>
          <div>
            <span>Paid</span>
            <strong>{inr(selected.paidPaise)}</strong>
          </div>
          <div>
            <span>Pending</span>
            <strong>{inr(selected.pendingPaise)}</strong>
          </div>
          <div>
            <span>Credit</span>
            <strong>{inr(selected.creditPaise)}</strong>
          </div>
        </div>
        {selected.notes && <p className="finance-notes">{selected.notes}</p>}
        {selected.voidedAt ? (
          <p className="finance-void-note">
            Expense voided by {selected.voidedBy}: {selected.voidReason}
          </p>
        ) : (
          <div className="finance-actions">
            <button
              className="ws-button ws-primary"
              onClick={() =>
                openEditor({
                  kind: "payment",
                  version: finance.version,
                  expense: selected,
                  idempotencyKey: crypto.randomUUID(),
                })
              }
            >
              Record payment
            </button>
            <button
              className="ws-button"
              onClick={() =>
                openEditor({
                  kind: "expense",
                  version: finance.version,
                  expense: selected,
                })
              }
            >
              Edit expense
            </button>
            <button
              className="ws-text-link"
              disabled={selected.payments.some((payment) => !payment.voidedAt)}
              onClick={() =>
                openEditor({
                  kind: "voidExpense",
                  version: finance.version,
                  expense: selected,
                })
              }
            >
              Void expense
            </button>
          </div>
        )}
        {!selected.voidedAt &&
          selected.payments.some((payment) => !payment.voidedAt) && (
            <p className="ws-help">
              Expenses with recorded payments remain in your tracker. Void only
              incorrect payment records.
            </p>
          )}
        <h3 className="finance-payment-heading">Payment history</h3>
        {!selected.payments.length ? (
          <p className="ws-help">No payments recorded for this service.</p>
        ) : (
          <ol className="finance-payments">
            {selected.payments.map((payment) => (
              <li key={payment.paymentId}>
                <div>
                  <strong>{inr(payment.amountPaise)}</strong>
                  <time dateTime={payment.paidOn}>{payment.paidOn}</time>
                </div>
                <p>
                  Recorded by {payment.recordedBy},{" "}
                  {planningTime(payment.recordedAt)}
                </p>
                {payment.note && <p>{payment.note}</p>}
                {payment.voidedAt ? (
                  <p className="finance-void-note">
                    Voided by {payment.voidedBy}: {payment.voidReason}
                  </p>
                ) : (
                  <button
                    className="ws-text-link"
                    onClick={() =>
                      openEditor({
                        kind: "voidPayment",
                        version: finance.version,
                        expense: selected,
                        payment,
                      })
                    }
                  >
                    Void incorrect record
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </PlanningDialog>
  );
}
