import { useState } from "react";
import axios from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Icon } from "../../components/ui/Icon";
import { apiMessage } from "../../lib/api";
import { changeFinance, getFinance, inr } from "../../lib/finance";
import type { FinanceChange } from "../../lib/finance";
import { planningTime } from "../../lib/planning";
import { ExpenseDetails } from "./ExpenseDetails";
import { FinanceEditor } from "./FinanceEditor";
import type { Editor } from "./FinanceEditor";

export function BudgetPage({ userId }: { userId: string }) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState("Active");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ["finance", userId],
    queryFn: ({ signal }) => getFinance(signal),
    refetchInterval: editor ? false : 30000,
    refetchOnWindowFocus: !editor,
    refetchIntervalInBackground: false,
  });
  const mutation = useMutation({
    mutationFn: ({
      change,
      version,
    }: {
      change: FinanceChange;
      version: number;
    }) => changeFinance(change, version),
    onSuccess: (result) => {
      cache.setQueryData(["finance", userId], result.data);
      const { version, currency, budgetPaise, totals } = result.data;
      cache.setQueryData(["finance-summary", userId], {
        version,
        currency,
        budgetPaise,
        totals,
      });
      setEditor(null);
      setNotice(
        result.receipt
          ? (result.replayed
              ? "This payment was already recorded. "
              : "Payment recorded. ") +
              inr(result.receipt.amountPaise) +
              " on " +
              result.receipt.paidOn +
              ". No money was transferred."
          : "Expense tracker updated.",
      );
    },
  });
  function openEditor(next: Editor) {
    mutation.reset();
    setNotice("");
    setEditor(next);
  }
  const finance = query.data;
  const selected = finance?.expenses.find((item) => item.id === selectedId);
  const expenses =
    finance?.expenses.filter(
      (item) =>
        (filter === "Voided" ? Boolean(item.voidedAt) : !item.voidedAt) &&
        (item.title + " " + item.notes)
          .toLowerCase()
          .includes(search.toLowerCase()),
    ) || [];
  return (
    <div className="finance-page">
      <div className="dash-page-heading">
        <div>
          <h1>Budget & expenses</h1>
          <p>Agreed costs, payments already made and what is still due.</p>
        </div>
        <button
          className="ws-button ws-primary"
          disabled={!finance || query.isError}
          onClick={() =>
            openEditor({ kind: "expense", version: finance!.version })
          }
        >
          <Icon name="plus" /> Add expense
        </button>
      </div>
      <p className="finance-privacy">
        <Icon name="lock" /> Only this wedding’s organizers can see these
        amounts. This is a tracker, with no fund transfers.
      </p>
      {notice && (
        <p className="finance-notice" role="status">
          {notice}
        </p>
      )}
      {query.isPending ? (
        <div className="plan-loading" role="status">
          Opening your expense tracker…
        </div>
      ) : query.isError ? (
        <div className="ws-form-error" role="alert">
          <p>{apiMessage(query.error)}</p>
          <button className="ws-button" onClick={() => query.refetch()}>
            Reload expenses
          </button>
        </div>
      ) : (
        finance && (
          <>
            <div className="finance-summary">
              <div>
                <span>Wedding budget</span>
                <strong>
                  {finance.budgetPaise === null
                    ? "Not set"
                    : inr(finance.budgetPaise)}
                </strong>
                <button
                  className="ws-text-link"
                  onClick={() =>
                    openEditor({ kind: "budget", version: finance.version })
                  }
                >
                  {finance.budgetPaise === null ? "Set budget" : "Edit budget"}
                </button>
              </div>
              <div>
                <span>Agreed costs</span>
                <strong>{inr(finance.totals.agreedPaise)}</strong>
                <small>Active service entries</small>
              </div>
              <div>
                <span>Payments recorded</span>
                <strong>{inr(finance.totals.paidPaise)}</strong>
                <small>Excludes voided records</small>
              </div>
              <div>
                <span>Pending dues</span>
                <strong>{inr(finance.totals.pendingPaise)}</strong>
                <small>Amounts still due by service</small>
              </div>
              <div>
                <span>Service credit</span>
                <strong>{inr(finance.totals.creditPaise)}</strong>
                <small>Recorded above agreed costs</small>
              </div>
            </div>
            {finance.totals.budgetRemainingPaise !== null && (
              <p
                className={
                  "finance-budget-note" +
                  (finance.totals.budgetRemainingPaise < 0 ? " is-over" : "")
                }
              >
                {finance.totals.budgetRemainingPaise < 0
                  ? "Agreed costs exceed your budget by " +
                    inr(-finance.totals.budgetRemainingPaise) +
                    "."
                  : inr(finance.totals.budgetRemainingPaise) +
                    " of your budget is not yet committed."}
              </p>
            )}
            <section className="dash-card finance-register">
              <div className="finance-toolbar">
                <div className="dash-tabs" aria-label="Expense records">
                  {["Active", "Voided"].map((value) => (
                    <button
                      key={value}
                      aria-pressed={filter === value}
                      className={filter === value ? "is-active" : ""}
                      onClick={() => setFilter(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                <label className="dash-search">
                  <Icon name="search" />
                  <input
                    type="search"
                    aria-label="Search expenses"
                    placeholder="Search service or note"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
              </div>
              {!expenses.length ? (
                <div className="dash-empty-section">
                  <h2>
                    {search
                      ? "No matching expenses"
                      : filter === "Voided"
                        ? "No voided expenses"
                        : "Start with an agreed service cost."}
                  </h2>
                  <p>
                    {search
                      ? "Try another service name or clear your search."
                      : filter === "Voided"
                        ? "Voided entries stay here with their original history and a reason."
                        : "Add catering, photography or another service. Record payments as they happen."}
                  </p>
                  {filter === "Active" && !search && (
                    <button
                      className="ws-button ws-primary"
                      onClick={() =>
                        openEditor({
                          kind: "expense",
                          version: finance.version,
                        })
                      }
                    >
                      Add your first expense
                    </button>
                  )}
                </div>
              ) : (
                <div
                  className="dash-table-wrap"
                  tabIndex={0}
                  aria-label="Service expenses, scroll horizontally for all columns"
                >
                  <table className="dash-table finance-table">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th>Agreed cost</th>
                        <th>Paid</th>
                        <th>Pending</th>
                        <th>Credit</th>
                        <th>
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.title}</strong>
                            <span className="finance-table-note">
                              {finance.departments.find(
                                (department) =>
                                  department.id === item.departmentId,
                              )?.name ||
                                (item.departmentId
                                  ? "Unlinked department"
                                  : "Separate expense")}
                            </span>
                          </td>
                          <td>{inr(item.agreedPaise)}</td>
                          <td>{inr(item.paidPaise)}</td>
                          <td>{inr(item.pendingPaise)}</td>
                          <td>{inr(item.creditPaise)}</td>
                          <td>
                            <button
                              className="ws-text-link"
                              onClick={() => setSelectedId(item.id)}
                              aria-label={"View " + item.title + " expense"}
                            >
                              View details <Icon name="arrow" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {finance.audit.length > 0 && (
              <details className="finance-history">
                <summary>
                  Expense change history ({finance.audit.length})
                </summary>
                <ol>
                  {finance.audit.map((event) => (
                    <li key={event.id}>
                      <div>
                        <strong>{event.action}</strong>
                        <span>
                          {event.actor}, {planningTime(event.at)}
                        </span>
                      </div>
                      {(event.after?.title || event.before?.title) && (
                        <p>{event.after?.title || event.before?.title}</p>
                      )}
                      {event.action === "Budget updated" ? (
                        <p>
                          {event.before?.budgetPaise == null
                            ? "No budget"
                            : inr(event.before.budgetPaise)}{" "}
                          to{" "}
                          {event.after?.budgetPaise == null
                            ? "No budget"
                            : inr(event.after.budgetPaise)}
                        </p>
                      ) : (
                        <>
                          {event.before?.agreedPaise !== undefined && (
                            <p>
                              Previous agreed cost:{" "}
                              {inr(event.before.agreedPaise)}
                            </p>
                          )}
                          {event.after?.agreedPaise !== undefined && (
                            <p>Agreed cost: {inr(event.after.agreedPaise)}</p>
                          )}
                        </>
                      )}
                      {event.reason && <p>Reason: {event.reason}</p>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            <p className="finance-footnote">
              Amounts are in Indian rupees. Voiding corrects a record and keeps
              its history; it does not reverse a real payment.
            </p>
          </>
        )
      )}
      {finance && selected && !editor && (
        <ExpenseDetails
          finance={finance}
          selected={selected}
          openEditor={openEditor}
          onClose={() => setSelectedId("")}
        />
      )}
      {finance && editor && (
        <FinanceEditor
          key={
            editor.kind +
            ("expense" in editor ? editor.expense?.id || "new" : "")
          }
          editor={editor}
          finance={finance}
          saving={mutation.isPending}
          error={mutation.isError ? apiMessage(mutation.error) : ""}
          canCorrect={
            axios.isAxiosError(mutation.error) &&
            mutation.error.response?.status === 422
          }
          onSave={(change) =>
            mutation.mutate({ change, version: editor.version })
          }
          onClose={() => {
            if (!mutation.isPending) setEditor(null);
          }}
          onReload={() => {
            setEditor(null);
            mutation.reset();
            void query.refetch();
          }}
        />
      )}
    </div>
  );
}
