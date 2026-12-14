import { Icon } from "../../components/ui/Icon";
import { planningTime } from "../../lib/planning";
import type { Department } from "../../lib/planning";

export function DepartmentCard({
  item,
  onOpen,
}: {
  item: Department;
  onOpen: () => void;
}) {
  return (
    <article
      className={
        "plan-department-card" +
        (item.attentionReasons.length ? " has-attention" : "")
      }
    >
      <div className="plan-department-identity">
        <span className="plan-section-label">{item.kind}</span>
        <h2>{item.name}</h2>
        <div className="plan-contact">
          <span>{item.contactRole || "Contact can be added later"}</span>
          {item.phone && (
            <a href={"tel:" + item.phone.replace(/[^+\d]/g, "")}>
              <Icon name="phone" />
              {item.phone}
            </a>
          )}
        </div>
      </div>
      <div className="plan-department-progress">
        <span
          className={
            "plan-status " + item.status.toLowerCase().replaceAll(" ", "-")
          }
        >
          {item.status}
        </span>
        <div className="plan-checklist-count">
          <span>Checklist</span>
          <strong>
            {item.completed} / {item.total}
          </strong>
        </div>
        <progress
          max={item.total || 1}
          value={item.completed}
          aria-label={item.name + " checklist completion"}
        />
      </div>
      <dl className="plan-card-facts">
        <div>
          <dt>Last progress</dt>
          <dd>{planningTime(item.lastProgressAt)}</dd>
        </div>
        <div>
          <dt>Deadline</dt>
          <dd>{item.deadline ? planningTime(item.deadline) : "Not set"}</dd>
        </div>
      </dl>
      <button className="ws-button" onClick={onOpen}>
        {item.canEdit ? "Open department" : "View progress"}
      </button>
      {item.attentionReasons.length > 0 && (
        <div className="plan-attention-reasons">
          <Icon name="flag" />
          <ul>
            {item.attentionReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
