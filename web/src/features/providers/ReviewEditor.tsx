import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ProviderDetails, Review } from "../../lib/providers";

const reviewSchema = z.object({
  departmentId: z.string(),
  rating: z.number().int().min(1).max(5),
  text: z
    .string()
    .trim()
    .min(10, "Tell other families about the service in at least 10 characters.")
    .max(1000),
});
export type ReviewValues = z.infer<typeof reviewSchema>;

export function ReviewEditor({
  initial,
  departments,
  saving,
  error,
  onSave,
  onCancel,
  onReload,
}: {
  initial?: Review;
  departments: ProviderDetails["canReview"];
  saving: boolean;
  error: string;
  onSave: (values: ReviewValues) => void;
  onCancel?: () => void;
  onReload: () => void;
}) {
  const form = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      departmentId: departments[0]?.departmentId || "",
      rating: initial?.rating || 5,
      text: initial?.text || "",
    },
  });
  return (
    <form
      className="provider-form provider-review-form"
      onSubmit={form.handleSubmit(onSave)}
    >
      <fieldset disabled={saving}>
        <h3>{initial ? "Edit your review" : "Share your experience"}</h3>
        {!initial && (
          <label>
            Completed service
            <select {...form.register("departmentId")} required>
              {departments.map((item) => (
                <option key={item.departmentId} value={item.departmentId}>
                  {item.departmentName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Rating
          <select {...form.register("rating", { valueAsNumber: true })}>
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} out of 5
              </option>
            ))}
          </select>
        </label>
        <label>
          Your experience
          <textarea
            rows={4}
            maxLength={1000}
            aria-invalid={Boolean(form.formState.errors.text)}
            placeholder="What should another family know about working with this service?"
            {...form.register("text")}
          />
          {form.formState.errors.text && (
            <small role="alert">{form.formState.errors.text.message}</small>
          )}
        </label>
        {error && (
          <div className="ws-form-error" role="alert">
            <p>{error}</p>
            <button className="ws-text-link" type="button" onClick={onReload}>
              Reload latest reviews
            </button>
          </div>
        )}
        <div className="provider-actions">
          <button className="ws-button ws-primary" disabled={saving}>
            {saving ? "Saving…" : initial ? "Save review" : "Post review"}
          </button>
          {onCancel && (
            <button
              className="ws-button"
              type="button"
              disabled={saving}
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
