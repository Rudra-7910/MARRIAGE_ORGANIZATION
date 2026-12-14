import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { apiMessage } from "../../lib/api";
import { changePlanning, getPlanning, workStatuses } from "../../lib/planning";
import type { Department, PlanningChange } from "../../lib/planning";
import { getTeam } from "../../lib/team";
import { PlanningDialog } from "./PlanningDialog";
import { DepartmentForm } from "./DepartmentForm";
import { DepartmentDetail } from "./DepartmentDetail";
import { DepartmentCard } from "./DepartmentCard";

export function TeamsPage({
  userId,
  attentionOnly = false,
}: {
  userId: string;
  attentionOnly?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [selected, setSelected] = useState<{
    id: string;
    version: number;
  } | null>(null);
  const [editor, setEditor] = useState<{
    item?: Department;
    version: number;
  } | null>(null);
  const [removing, setRemoving] = useState<Department | null>(null);
  const cache = useQueryClient();
  const editing = Boolean(selected || editor || removing);
  const query = useQuery({
    queryKey: ["planning", userId],
    queryFn: ({ signal }) => getPlanning(signal),
    refetchInterval: editing ? false : 30000,
    refetchOnWindowFocus: !editing,
    refetchIntervalInBackground: false,
  });
  const team = useQuery({
    queryKey: ["wedding-team", userId],
    queryFn: ({ signal }) => getTeam(signal),
    enabled: Boolean(query.data?.canManage),
    staleTime: 0,
  });
  const mutation = useMutation({
    mutationFn: ({
      change,
      version,
    }: {
      change: PlanningChange;
      version: number;
    }) => changePlanning(change, version),
    onSuccess: (next, input) => {
      cache.setQueryData(["planning", userId], next);
      setSelected((current) =>
        current ? { ...current, version: next.version } : null,
      );
      if (["addDepartment", "editDepartment"].includes(input.change.action))
        setEditor(null);
      if (input.change.action === "removeDepartment") {
        setRemoving(null);
        setSelected(null);
      }
    },
  });
  const data = query.data;
  const department = data?.departments.find((item) => item.id === selected?.id);
  const departments =
    data?.departments.filter(
      (item) =>
        (!attentionOnly || item.attentionReasons.length > 0) &&
        (status === "All" || item.status === status) &&
        (item.name + " " + item.contactRole)
          .toLowerCase()
          .includes(search.toLowerCase()),
    ) || [];
  return (
    <div
      className={
        "planning-page" + (attentionOnly ? " planning-attention-page" : "")
      }
    >
      <div className="dash-page-heading">
        <div>
          <h1>{attentionOnly ? "Need Your Attention" : "Teams & Services"}</h1>
          <p>
            {attentionOnly
              ? "Review help requests, missed deadlines and departments without recent updates."
              : "Track work across family teams and vendors. Update progress or contact a department."}
          </p>
        </div>
        {data?.canManage && !attentionOnly && (
          <button
            className="ws-button ws-primary"
            disabled={query.isError}
            onClick={() => {
              mutation.reset();
              setEditor({ version: data.version });
            }}
          >
            <Icon name="plus" />
            Add department
          </button>
        )}
      </div>
      {query.isPending ? (
        <div className="plan-loading" role="status">
          Opening your shared plan…
        </div>
      ) : query.isError ? (
        <div className="plan-empty" role="alert">
          <p>{apiMessage(query.error)}</p>
          <button className="ws-button" onClick={() => query.refetch()}>
            Reload plan
          </button>
        </div>
      ) : (
        data && (
          <>
            <div className="plan-metrics">
              {[
                {
                  label: "Departments",
                  count: data.departments.length,
                  note: "Family teams & vendors",
                },
                {
                  label: "In progress",
                  count: data.departments.filter(
                    (item) => item.status === "In progress",
                  ).length,
                  note: "Moving things forward",
                },
                {
                  label: "Done",
                  count: data.departments.filter(
                    (item) => item.status === "Done",
                  ).length,
                  note: "One less thing to follow up",
                },
                {
                  label: "Need attention",
                  count: data.departments.filter(
                    (item) => item.attentionReasons.length,
                  ).length,
                  note: "Grouped by department",
                },
              ].map((item) => (
                <div className="plan-metric" key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                  <small>{item.note}</small>
                </div>
              ))}
            </div>
            <div className="plan-toolbar">
              <label className="plan-search">
                <Icon name="search" />
                <input
                  type="search"
                  aria-label="Search departments"
                  placeholder="Find a department or contact…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
              <select
                aria-label="Filter by work status"
                value={status}
                onChange={(event) => setStatus(event.target.value)}
              >
                <option>All</option>
                {workStatuses.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
              {!attentionOnly && (
                <Link className="ws-text-link" to="/app/attention">
                  <Icon name="flag" />
                  View attention requests
                </Link>
              )}
            </div>
            {attentionOnly && (
              <div className="plan-settings">
                <div>
                  <strong>Flag departments without recent progress</strong>
                  <p>
                    Unfinished work appears here after {data.staleAfterDays}{" "}
                    days without a meaningful progress update. Contact edits and
                    page views don’t reset the timer.
                  </p>
                </div>
                {data.canManage && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const values = new FormData(event.currentTarget);
                      mutation.mutate({
                        change: {
                          action: "updateSettings",
                          staleAfterDays: Number(values.get("days")),
                        },
                        version: data.version,
                      });
                    }}
                  >
                    <label>
                      Days without progress
                      <input
                        key={data.staleAfterDays}
                        name="days"
                        type="number"
                        min={1}
                        max={30}
                        required
                        defaultValue={data.staleAfterDays}
                      />
                    </label>
                    <button className="ws-button" disabled={mutation.isPending}>
                      Save interval
                    </button>
                  </form>
                )}
              </div>
            )}
            {!departments.length ? (
              <div className="plan-empty">
                <span className="plan-empty-icon">
                  <Icon name={attentionOnly ? "check" : "people"} />
                </span>
                <h2>
                  {search || status !== "All"
                    ? "No departments match these filters."
                    : attentionOnly
                      ? "No departments need attention"
                      : "No departments yet"}
                </h2>
                <p>
                  {attentionOnly
                    ? "Open requests, missed deadlines and stale updates will appear here. Completed work is excluded from automatic checks."
                    : "Add your family teams or outside vendors. They don’t need an account for you to keep their details here."}
                </p>
                {data.canManage &&
                  !attentionOnly &&
                  !search &&
                  status === "All" && (
                    <button
                      className="ws-button ws-primary"
                      disabled={mutation.isPending}
                      onClick={() =>
                        mutation.mutate({
                          change: { action: "applyTemplate" },
                          version: data.version,
                        })
                      }
                    >
                      Start with the wedding checklist <Icon name="plus" />
                    </button>
                  )}
              </div>
            ) : (
              <div className="plan-department-list">
                <div className="plan-register-heading" aria-hidden="true">
                  <span>Department & contact</span>
                  <span>Work status & checklist</span>
                  <span>Last progress & deadline</span>
                  <span />
                </div>
                {departments.map((item) => (
                  <DepartmentCard
                    key={item.id}
                    item={item}
                    onOpen={() => {
                      mutation.reset();
                      setSelected({ id: item.id, version: data.version });
                    }}
                  />
                ))}
              </div>
            )}
            {data.canManage &&
              !attentionOnly &&
              data.departments.length > 0 && (
                <p className="plan-hint">
                  <button
                    className="ws-text-link"
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({
                        change: { action: "applyTemplate" },
                        version: data.version,
                      })
                    }
                  >
                    Add any missing starter departments
                  </button>{" "}
                  Existing teams are kept.
                </p>
              )}
            {mutation.isError && !selected && !editor && !removing && (
              <div className="ws-form-error" role="alert">
                <p>{apiMessage(mutation.error)}</p>
                <button
                  className="ws-text-link"
                  onClick={() => {
                    mutation.reset();
                    query.refetch();
                  }}
                >
                  Reload latest plan
                </button>
              </div>
            )}
            <p className="plan-footnote">
              Saved updates refresh across your team. For urgent changes, call
              your organizer.
            </p>
          </>
        )
      )}
      {department && selected && !query.isError && (
        <PlanningDialog
          title={department.name}
          wide
          onClose={() => {
            if (!mutation.isPending) {
              setSelected(null);
              mutation.reset();
            }
          }}
        >
          <DepartmentDetail
            item={department}
            saving={mutation.isPending}
            error={mutation.isError ? apiMessage(mutation.error) : ""}
            onChange={(change, onSuccess) =>
              mutation.mutate(
                { change, version: selected.version },
                { onSuccess },
              )
            }
            onEdit={() => {
              mutation.reset();
              setEditor({ item: department, version: selected.version });
            }}
            onRemove={() => {
              mutation.reset();
              setRemoving(department);
            }}
            onReload={async () => {
              setSelected(null);
              mutation.reset();
              await query.refetch();
            }}
          />
        </PlanningDialog>
      )}
      {editor && (
        <PlanningDialog
          title={editor.item ? "Edit department" : "Add department"}
          onClose={() => {
            if (!mutation.isPending) setEditor(null);
          }}
        >
          <DepartmentForm
            initial={editor.item}
            members={team.data?.members || []}
            membersLoading={team.isPending}
            membersError={team.isError ? apiMessage(team.error) : ""}
            onRetryMembers={() => team.refetch()}
            onReload={() => {
              setEditor(null);
              setSelected(null);
              mutation.reset();
              query.refetch();
            }}
            saving={mutation.isPending}
            error={mutation.isError ? apiMessage(mutation.error) : ""}
            onSave={(values) =>
              mutation.mutate({
                change: editor.item
                  ? { action: "editDepartment", id: editor.item.id, values }
                  : { action: "addDepartment", values },
                version: editor.version,
              })
            }
          />
        </PlanningDialog>
      )}
      {removing && (
        <PlanningDialog
          title="Remove this department?"
          onClose={() => {
            if (!mutation.isPending) setRemoving(null);
          }}
        >
          <p>
            {removing.name}, its checklist and recent updates will be removed.
            This won’t remove anyone from the wedding.
          </p>
          {mutation.isError && (
            <p className="ws-form-error" role="alert">
              {apiMessage(mutation.error)}
            </p>
          )}
          <div className="ws-form-actions">
            <button
              className="ws-button"
              disabled={mutation.isPending}
              onClick={() => setRemoving(null)}
            >
              Keep department
            </button>
            <button
              className="ws-button plan-destructive"
              disabled={mutation.isPending}
              onClick={() =>
                mutation.mutate({
                  change: { action: "removeDepartment", id: removing.id },
                  version: selected?.version ?? data!.version,
                })
              }
            >
              Remove department
            </button>
          </div>
        </PlanningDialog>
      )}
    </div>
  );
}
