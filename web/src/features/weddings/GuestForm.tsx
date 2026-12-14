import { apiMessage } from "../../lib/api";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Icon } from "../../components/ui/Icon";
import { saveGuest } from "../../lib/invitations";
import type { GuestRecord } from "../../lib/invitations";

const guestSchema = z.object({
  name: z.string().trim().min(2, "Enter the guest or family name.").max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  side: z.enum(["Bride", "Groom", "Both"]),
});

export function GuestForm({
  guest,
  userId,
  onClose,
}: {
  guest?: GuestRecord;
  userId: string;
  onClose: () => void;
}) {
  const cache = useQueryClient();
  const form = useForm({
    resolver: zodResolver(guestSchema),
    defaultValues: {
      name: guest?.name || "",
      email: guest?.email || "",
      side: guest?.side || "Both",
    },
  });
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof guestSchema>) =>
      saveGuest(values, guest),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["guests", userId] });
      if (guest)
        await cache.invalidateQueries({
          queryKey: ["invitation", userId, guest.id],
        });
      onClose();
    },
  });
  return (
    <section className="dash-card invite-add-card">
      <div className="invite-card-title">
        <h2>{guest ? "Edit guest / family" : "Add guest / family"}</h2>
        <button
          className="ws-button"
          onClick={onClose}
          disabled={mutation.isPending}
          aria-label="Close guest form"
        >
          <Icon name="close" />
        </button>
      </div>
      <form
        className="ws-form"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <fieldset disabled={mutation.isPending} className="invite-guest-fields">
          <label>
            Guest / family name
            <input
              autoFocus
              maxLength={120}
              placeholder="e.g. Gupta Parivar"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <small role="alert">{form.formState.errors.name.message}</small>
            )}
          </label>
          <label>
            Email address
            <input
              type="email"
              maxLength={254}
              placeholder="The family’s email address"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <small role="alert">{form.formState.errors.email.message}</small>
            )}
          </label>
          <label>
            Family side
            <select {...form.register("side")}>
              <option value="Bride">Bride’s side</option>
              <option value="Groom">Groom’s side</option>
              <option value="Both">Both sides</option>
            </select>
          </label>
        </fieldset>
        {guest?.status === "failed" && (
          <p className="invite-caption">
            Saving changes clears the rejected email draft. Prepare a fresh
            invitation with the corrected details.
          </p>
        )}
        {mutation.isError && (
          <p className="ws-form-error" role="alert">
            {apiMessage(mutation.error)}
          </p>
        )}
        <div className="invite-actions">
          <button
            className="ws-button ws-primary"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Saving…" : "Save guest / family"}
          </button>
          <button
            type="button"
            className="ws-button"
            disabled={mutation.isPending}
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
