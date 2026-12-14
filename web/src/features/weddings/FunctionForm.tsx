import { useForm } from "react-hook-form";
import type { FunctionInput, WeddingFunction } from "../../lib/planning";
import type { Workspace } from "../../lib/weddings";

export function FunctionForm({
  initial,
  wedding,
  saving,
  error,
  onSave,
  onReload,
}: {
  initial?: WeddingFunction;
  wedding: Workspace["wedding"];
  saving: boolean;
  error: string;
  onSave: (values: FunctionInput) => void;
  onReload: () => void;
}) {
  const { register, handleSubmit } = useForm<FunctionInput>({
    defaultValues: initial || {
      name: "",
      startsAt: "",
      endsAt: "",
      venue: wedding!.venue,
      address: wedding!.address,
      city: wedding!.city,
      guestVisible: false,
    },
  });
  return (
    <form className="plan-form" onSubmit={handleSubmit(onSave)}>
      <fieldset disabled={saving}>
        <p className="plan-muted">
          Enter all times in Indian Standard Time (IST).
        </p>
        <label>
          Function name
          <input
            required
            minLength={2}
            maxLength={100}
            placeholder="e.g. Mehendi or Sangeet"
            {...register("name")}
          />
        </label>
        <div className="plan-field-grid">
          <label>
            Starts at (IST)
            <input required type="datetime-local" {...register("startsAt")} />
          </label>
          <label>
            Ends at (IST)
            <input required type="datetime-local" {...register("endsAt")} />
          </label>
        </div>
        <label>
          Venue
          <input
            required
            minLength={2}
            maxLength={160}
            {...register("venue")}
          />
        </label>
        <label>
          Full address
          <textarea
            required
            minLength={5}
            maxLength={500}
            {...register("address")}
          />
        </label>
        <label>
          City & state
          <input required minLength={2} maxLength={100} {...register("city")} />
        </label>
        <label className="plan-checkbox">
          <input type="checkbox" {...register("guestVisible")} />
          <span>
            Show on the public guest website
            <small>
              Anyone with your wedding website link can see this function. Leave
              this off for family planning.
            </small>
          </span>
        </label>
        {error && (
          <div className="ws-form-error" role="alert">
            <p>{error}</p>
            <button type="button" className="ws-text-link" onClick={onReload}>
              Discard draft & reload latest plan
            </button>
          </div>
        )}
        <div className="ws-form-actions">
          <button className="ws-button ws-primary" disabled={saving}>
            {saving ? "Saving…" : "Save function"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
