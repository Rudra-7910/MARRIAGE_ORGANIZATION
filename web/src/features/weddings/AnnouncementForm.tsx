import { apiMessage } from "../../lib/api";
import type { AnnouncementInput } from "../../lib/site";
import { PlanningDialog } from "./PlanningDialog";
import type { UseFormReturn } from "react-hook-form";
import type { UseQueryResult } from "@tanstack/react-query";
import type { Planning } from "../../lib/planning";

export function AnnouncementForm({
  title,
  form,
  planning,
  saving,
  error,
  conflict,
  refreshing,
  refreshError,
  onSave,
  onReload,
  onClose,
}: {
  title: string;
  form: UseFormReturn<AnnouncementInput>;
  planning: UseQueryResult<Planning>;
  saving: boolean;
  error: string;
  conflict: boolean;
  refreshing: boolean;
  refreshError: boolean;
  onSave: (input: AnnouncementInput) => void;
  onReload: () => void;
  onClose: () => void;
}) {
  const scope = form.watch("scope");
  const selectedIds = form.watch("functionIds");
  const published = form.watch("published");

  return (
    <PlanningDialog
      title={title}
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      <form
        className="media-form announcement-form"
        onSubmit={form.handleSubmit((values) => {
          const functionIds = values.functionIds.filter((id) =>
            planning.data?.functions.some((item) => item.id === id),
          );
          if (values.scope === "functions" && !functionIds.length) {
            form.setError("functionIds", {
              type: "validate",
              message: "Choose at least one function.",
            });
            return;
          }
          const input = {
            ...values,
            functionIds: values.scope === "public" ? [] : functionIds,
          };
          onSave(input);
        })}
      >
        <label>
          Update title
          <input
            type="text"
            autoComplete="off"
            minLength={2}
            maxLength={120}
            {...form.register("title", {
              required: "Add a title.",
              minLength: {
                value: 2,
                message: "Use at least 2 characters.",
              },
              maxLength: 120,
            })}
          />
        </label>
        {form.formState.errors.title && (
          <p className="ws-error" role="alert">
            {form.formState.errors.title.message}
          </p>
        )}
        <label>
          Message
          <textarea
            rows={5}
            minLength={3}
            maxLength={1000}
            {...form.register("text", {
              required: "Write your guest update.",
              minLength: {
                value: 3,
                message: "Use at least 3 characters.",
              },
              maxLength: 1000,
            })}
          />
        </label>
        {form.formState.errors.text && (
          <p className="ws-error" role="alert">
            {form.formState.errors.text.message}
          </p>
        )}
        <fieldset className="announcement-audience-fields">
          <legend>Who can see this update?</legend>
          <label>
            <input type="radio" value="public" {...form.register("scope")} />
            <span>Everyone on the wedding website</span>
          </label>
          <label>
            <input type="radio" value="functions" {...form.register("scope")} />
            <span>Families invited to selected functions</span>
          </label>
        </fieldset>
        {scope === "functions" && (
          <fieldset className="announcement-function-fields">
            <legend>Select functions</legend>
            {planning.isPending ? (
              <p role="status">Opening your function list…</p>
            ) : planning.isError ? (
              <div>
                <p className="ws-error" role="alert">
                  {apiMessage(planning.error)}
                </p>
                <button
                  type="button"
                  className="ws-button"
                  onClick={() => void planning.refetch()}
                >
                  Reload functions
                </button>
              </div>
            ) : !planning.data.functions.length ? (
              <p>
                No functions have been added yet. Add a function before
                publishing a function-specific update.
              </p>
            ) : (
              planning.data.functions.map((item) => (
                <label key={item.id}>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(item.id)}
                    onChange={(event) => {
                      form.setValue(
                        "functionIds",
                        event.target.checked
                          ? [...selectedIds, item.id]
                          : selectedIds.filter((id) => id !== item.id),
                        { shouldDirty: true },
                      );
                      form.clearErrors("functionIds");
                    }}
                  />
                  <span>{item.name}</span>
                </label>
              ))
            )}
            {form.formState.errors.functionIds && (
              <p className="ws-error" role="alert">
                {form.formState.errors.functionIds.message}
              </p>
            )}
          </fieldset>
        )}
        <label className="announcement-publish">
          <input type="checkbox" {...form.register("published")} />
          <span>Publish this update now</span>
        </label>
        <p className="media-muted">
          {published
            ? "This update will be visible to the selected audience."
            : "Drafts are only visible to organizers."}
        </p>
        {Boolean(error) && (
          <div className="announcement-error" role="alert">
            <p>{error}</p>
            {conflict && (
              <>
                <p>
                  Your draft has been kept. Reload the current list, review your
                  draft and save again.
                </p>
                <button
                  type="button"
                  className="ws-button"
                  disabled={refreshing}
                  onClick={onReload}
                >
                  Reload latest updates
                </button>
              </>
            )}
          </div>
        )}
        {refreshError && (
          <p className="ws-error" role="alert">
            The latest updates could not be loaded. Your draft is still here.
          </p>
        )}
        <div className="announcement-actions">
          <button
            type="submit"
            className="ws-button ws-primary"
            disabled={
              saving ||
              (scope === "functions" &&
                (!planning.data?.functions.length || planning.isError))
            }
            aria-busy={saving}
          >
            {saving
              ? "Saving update…"
              : published
                ? "Publish update"
                : "Save draft"}
          </button>
          <button
            type="button"
            className="ws-button"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </form>
    </PlanningDialog>
  );
}
