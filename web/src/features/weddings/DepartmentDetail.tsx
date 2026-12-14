import { useForm } from "react-hook-form";
import { Icon } from "../../components/ui/Icon";
import { planningTime, workStatuses } from "../../lib/planning";
import type {
  Department,
  PlanningChange,
  WorkStatus,
} from "../../lib/planning";

export function DepartmentDetail({
  item,
  saving,
  error,
  onChange,
  onEdit,
  onRemove,
  onReload,
}: {
  item: Department;
  saving: boolean;
  error: string;
  onChange: (change: PlanningChange, onSuccess?: () => void) => void;
  onEdit: () => void;
  onRemove: () => void;
  onReload: () => void;
}) {
  const progress = useForm<{
    status: WorkStatus;
    note: string;
    onBehalf: boolean;
  }>({ defaultValues: { status: item.status, note: "", onBehalf: false } });
  const checklist = useForm<{ title: string }>();
  const flag = useForm<{ reason: string }>();
  return (
    <div className="plan-detail">
      <div className="plan-detail-summary">
        <span
          className={
            "plan-status " + item.status.toLowerCase().replaceAll(" ", "-")
          }
        >
          {item.status}
        </span>
        <span>{item.kind}</span>
        {item.phone && (
          <a
            className="ws-button"
            href={"tel:" + item.phone.replace(/[^+\d]/g, "")}
          >
            <Icon name="phone" />
            {item.contactRole || "Call contact"}
          </a>
        )}
        {item.canManage && (
          <button className="ws-text-link" onClick={onEdit}>
            Edit details & access
          </button>
        )}
      </div>
      {error && (
        <div className="ws-form-error" role="alert">
          <p>{error}</p>
          <button className="ws-text-link" onClick={onReload}>
            Close draft & reload latest plan
          </button>
        </div>
      )}
      {item.attentionReasons.length > 0 && (
        <div className="plan-attention-reasons">
          <Icon name="flag" />
          <ul>
            {item.attentionReasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          {item.hasManualFlag && item.canManage && (
            <button
              className="ws-button"
              disabled={saving}
              onClick={() =>
                onChange({ action: "resolveAttention", id: item.id })
              }
            >
              Resolve flag
            </button>
          )}
        </div>
      )}
      <dl className="plan-card-facts">
        <div>
          <dt>Last meaningful progress</dt>
          <dd>{planningTime(item.lastProgressAt)}</dd>
        </div>
        <div>
          <dt>Next deadline</dt>
          <dd>{item.deadline ? planningTime(item.deadline) : "Not set"}</dd>
        </div>
      </dl>
      {!item.canEdit ? (
        <p className="plan-hint">
          You can follow this team’s progress. Detailed notes and checklist
          editing are available to its assigned members and organizers.
        </p>
      ) : (
        <>
          {item.notes && (
            <section className="plan-detail-section">
              <h3>Internal notes</h3>
              <p className="plan-note">{item.notes}</p>
            </section>
          )}
          <section className="plan-detail-section">
            <h3>Update the team</h3>
            <form
              className="plan-form"
              onSubmit={progress.handleSubmit((values) =>
                onChange({ action: "updateWork", id: item.id, ...values }, () =>
                  progress.reset({ ...values, note: "", onBehalf: false }),
                ),
              )}
            >
              <fieldset disabled={saving}>
                <div className="plan-field-grid">
                  <label>
                    Work status
                    <select {...progress.register("status")}>
                      {workStatuses.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Progress note
                    <textarea
                      maxLength={2000}
                      placeholder="What has moved forward?"
                      {...progress.register("note")}
                    />
                  </label>
                </div>
                {item.canManage && (
                  <label className="plan-checkbox">
                    <input type="checkbox" {...progress.register("onBehalf")} />
                    <span>Recording this on behalf of the vendor</span>
                  </label>
                )}
                <button className="ws-button ws-primary" disabled={saving}>
                  Save progress update
                </button>
              </fieldset>
            </form>
          </section>
          <section className="plan-detail-section">
            <div className="plan-section-title">
              <h3>Shared checklist</h3>
              <span>
                {item.completed} / {item.total} done
              </span>
            </div>
            {!item.checklist?.length && (
              <p className="plan-muted">
                Add the things this team needs to get done.
              </p>
            )}
            <ul className="plan-checklist">
              {item.checklist?.map((task) => (
                <li key={task.id}>
                  <span>{task.title}</span>
                  <select
                    aria-label={"Status for " + task.title}
                    value={task.status}
                    disabled={saving}
                    onChange={(event) =>
                      onChange({
                        action: "updateChecklistItem",
                        id: item.id,
                        itemId: task.id,
                        status: event.target.value as WorkStatus,
                      })
                    }
                  >
                    {workStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                  {item.canManage && (
                    <button
                      className="ws-text-link plan-danger"
                      disabled={saving}
                      onClick={() =>
                        onChange({
                          action: "removeChecklistItem",
                          id: item.id,
                          itemId: task.id,
                        })
                      }
                      aria-label={"Remove " + task.title}
                    >
                      <Icon name="close" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <form
              className="plan-add-item"
              onSubmit={checklist.handleSubmit((values) =>
                onChange(
                  {
                    action: "addChecklistItem",
                    id: item.id,
                    title: values.title,
                  },
                  () => checklist.reset({ title: "" }),
                ),
              )}
            >
              <input
                required
                minLength={2}
                maxLength={160}
                placeholder="Add a checklist item"
                aria-label="New checklist item"
                disabled={saving}
                {...checklist.register("title")}
              />
              <button className="ws-button" disabled={saving}>
                <Icon name="plus" />
                Add
              </button>
            </form>
          </section>
          <section className="plan-detail-section">
            <h3>Need an organizer’s help?</h3>
            <form
              className="plan-add-item"
              onSubmit={flag.handleSubmit((values) =>
                onChange(
                  {
                    action: "raiseAttention",
                    id: item.id,
                    reason: values.reason,
                  },
                  () => flag.reset({ reason: "" }),
                ),
              )}
            >
              <input
                required
                minLength={3}
                maxLength={500}
                placeholder="Briefly explain what you need"
                aria-label="Attention request reason"
                disabled={saving}
                {...flag.register("reason")}
              />
              <button className="ws-button" disabled={saving}>
                <Icon name="flag" />
                Raise flag
              </button>
            </form>
            <p className="plan-muted">
              This keeps your current work status. Only organizers can resolve
              the request.
            </p>
          </section>
          <section className="plan-detail-section">
            <h3>Recent updates</h3>
            <ol className="plan-history">
              {item.updates?.map((update) => (
                <li key={update.id}>
                  <strong>
                    {update.actor}
                    {update.onBehalf ? " (on behalf of vendor)" : ""}
                  </strong>
                  <p>{update.message}</p>
                  <time dateTime={update.at}>{planningTime(update.at)}</time>
                </li>
              ))}
            </ol>
            <small className="plan-muted">
              The latest 30 updates are kept for each department.
            </small>
          </section>
        </>
      )}
      {item.canManage && (
        <div className="plan-detail-footer">
          <button
            className="ws-text-link plan-danger"
            disabled={saving}
            onClick={onRemove}
          >
            Remove department
          </button>
        </div>
      )}
    </div>
  );
}
