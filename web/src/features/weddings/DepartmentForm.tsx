import { useForm } from "react-hook-form";
import type { Department, DepartmentInput } from "../../lib/planning";
import type { Team } from "../../lib/team";

export function DepartmentForm({
  initial,
  members,
  membersLoading,
  membersError,
  onRetryMembers,
  onReload,
  saving,
  error,
  onSave,
}: {
  initial?: Department;
  members: Team["members"];
  membersLoading: boolean;
  membersError: string;
  onRetryMembers: () => void;
  onReload: () => void;
  saving: boolean;
  error: string;
  onSave: (values: DepartmentInput) => void;
}) {
  const assignableMembers = members.filter(
    (member) => member.role === "Manager" || member.role === "Worker",
  );
  const form = useForm<DepartmentInput>({
    defaultValues: {
      name: initial?.name || "",
      kind: initial?.kind || "Family team",
      contactRole: initial?.contactRole || "",
      phone: initial?.phone || "",
      notes: initial?.notes || "",
      deadline: initial?.deadline || "",
      memberIds: initial?.memberIds || [],
    },
  });
  return (
    <form className="plan-form" onSubmit={form.handleSubmit(onSave)}>
      <fieldset disabled={saving}>
        <label>
          Department / service name
          <input
            required
            minLength={2}
            maxLength={100}
            placeholder="e.g. Catering or Family decoration team"
            {...form.register("name")}
          />
        </label>
        <label>
          Managed by
          <select {...form.register("kind")}>
            <option>Family team</option>
            <option>Outside vendor</option>
          </select>
        </label>
        <div className="plan-field-grid">
          <label>
            Contact role / service name
            <input maxLength={100} {...form.register("contactRole")} />
          </label>
          <label>
            Phone (optional)
            <input type="tel" maxLength={20} {...form.register("phone")} />
          </label>
        </div>
        <label>
          Next deadline (IST, optional)
          <input type="datetime-local" {...form.register("deadline")} />
        </label>
        <label>
          Internal notes
          <textarea maxLength={2000} rows={3} {...form.register("notes")} />
        </label>
        <div className="plan-member-picker">
          <strong>Who can update this department?</strong>
          <p>
            Organizers already have access. Assigned Managers and Workers can
            update this department’s work and see its notes.
          </p>
          {membersLoading ? (
            <p role="status">Loading wedding members…</p>
          ) : membersError ? (
            <div role="alert">
              <p>{membersError}</p>
              <button
                className="ws-button"
                type="button"
                onClick={onRetryMembers}
              >
                Reload members
              </button>
            </div>
          ) : assignableMembers.length ? (
            assignableMembers.map((member) => (
              <label className="plan-checkbox" key={member.id}>
                <input
                  type="checkbox"
                  value={member.id}
                  {...form.register("memberIds")}
                />
                <span>
                  {member.name}
                  <small>{member.role}</small>
                </span>
              </label>
            ))
          ) : (
            <p>
              Invite helpers through People & Access, then assign them here.
              Outside vendors can stay account-free.
            </p>
          )}
        </div>
        {error && (
          <div role="alert" className="ws-form-error">
            <p>{error}</p>
            <button type="button" className="ws-text-link" onClick={onReload}>
              Discard draft & reload latest plan
            </button>
          </div>
        )}
        <div className="ws-form-actions">
          <button
            className="ws-button ws-primary"
            disabled={saving || membersLoading || Boolean(membersError)}
          >
            {saving ? "Saving…" : "Save department"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
