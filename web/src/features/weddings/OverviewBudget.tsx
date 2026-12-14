import { apiMessage } from "../../lib/api";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { inr } from "../../lib/finance";
import type { FinanceSummary } from "../../lib/finance";
import type { UseQueryResult } from "@tanstack/react-query";

export function OverviewBudget({
  finance,
}: {
  finance: UseQueryResult<FinanceSummary>;
}) {
  return (
    <section
      className="plan-overview overview-finance"
      aria-label="Private spending summary"
    >
      <div className="celebration-card-heading">
        <div>
          <h2>Budget summary</h2>
          <p>Visible to your wedding’s organizers only.</p>
        </div>
        <Link className="ws-text-link" to="/app/budget">
          Open budget <Icon name="arrow" />
        </Link>
      </div>
      {finance.isPending ? (
        <p role="status">Loading spending totals…</p>
      ) : finance.isError ? (
        <div role="alert">
          <p>{apiMessage(finance.error)}</p>
          <button className="ws-button" onClick={() => finance.refetch()}>
            Reload spending
          </button>
        </div>
      ) : (
        finance.data && (
          <div className="plan-metrics">
            {[
              {
                label: "Wedding budget",
                value:
                  finance.data.budgetPaise === null
                    ? "Not set"
                    : inr(finance.data.budgetPaise),
              },
              {
                label: "Agreed costs",
                value: inr(finance.data.totals.agreedPaise),
              },
              {
                label: "Paid so far",
                value: inr(finance.data.totals.paidPaise),
              },
              {
                label: "Pending dues",
                value: inr(finance.data.totals.pendingPaise),
              },
            ].map((item) => (
              <div className="plan-metric" key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        )
      )}
    </section>
  );
}
