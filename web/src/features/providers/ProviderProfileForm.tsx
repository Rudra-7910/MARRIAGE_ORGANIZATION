import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Icon } from "../../components/ui/Icon";
import { apiMessage } from "../../lib/api";
import { providerCategories, saveProvider } from "../../lib/providers";
import type { Provider } from "../../lib/providers";
import { PlacePicker } from "../integrations/PlacePicker";

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your service name.").max(120),
  category: z.enum([
    "catering",
    "photography",
    "decoration",
    "lighting",
    "tent",
    "music",
  ]),
  description: z
    .string()
    .trim()
    .min(20, "Describe your service in at least 20 characters.")
    .max(2000),
  phone: z.string().trim().min(7, "Enter a contact number.").max(20),
  address: z
    .string()
    .trim()
    .min(5, "Enter the full business address.")
    .max(500),
  city: z.string().trim().min(2, "Enter your city and state.").max(100),
  latitude: z.number({ error: "Enter a latitude." }).min(-90).max(90),
  longitude: z.number({ error: "Enter a longitude." }).min(-180).max(180),
  googlePlaceId: z.string().max(300),
  serviceRadiusKm: z
    .number({ error: "Enter a service radius." })
    .int()
    .min(1)
    .max(1000),
  availability: z.string().trim().max(1000),
  portfolioText: z
    .string()
    .max(12000)
    .refine((value) => {
      const urls = value
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      return (
        urls.length <= 12 &&
        urls.every(
          (url) =>
            z
              .url({ protocol: /^https$/ })
              .max(1000)
              .safeParse(url).success,
        )
      );
    }, "Add up to 12 valid HTTPS image URLs, one per line."),
  published: z.boolean(),
});
type ProfileValues = z.infer<typeof profileSchema>;

export function ProviderProfileForm({
  initial,
  userId,
  onReload,
}: {
  initial: Provider | null;
  userId: string;
  onReload: () => void;
}) {
  const cache = useQueryClient();
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: initial?.name || "",
      category: initial?.category || "catering",
      description: initial?.description || "",
      phone: initial?.phone || "",
      address: initial?.address || "",
      city: initial?.city || "",
      latitude: initial?.latitude,
      longitude: initial?.longitude,
      googlePlaceId: initial?.googlePlaceId || "",
      serviceRadiusKm: initial?.serviceRadiusKm || 50,
      availability: initial?.availability || "",
      portfolioText: initial?.portfolioUrls.join("\n") || "",
      published: initial?.published ?? false,
    },
  });
  const save = useMutation({
    mutationFn: (values: ProfileValues) => {
      const { portfolioText, ...profile } = values;
      return saveProvider({
        ...profile,
        portfolioUrls: portfolioText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        version: initial?.version || 0,
      });
    },
    onSuccess: async (next) => {
      cache.setQueryData<{ profile: Provider | null; canModerate: boolean }>(
        ["my-provider", userId],
        (current) =>
          current ? { ...current, profile: next.profile } : undefined,
      );
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["provider-directory"] }),
        cache.invalidateQueries({ queryKey: ["provider", next.profile.id] }),
      ]);
    },
  });
  const errors = form.formState.errors;
  return (
    <div className="provider-account-grid">
      <form
        className="provider-form"
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
      >
        <fieldset disabled={save.isPending}>
          <section className="provider-form-section">
            <h2>Your business</h2>
            <p>
              One account, one service profile. No wedding registration
              required.
            </p>
            <div className="provider-field-grid">
              <label>
                Service / business name
                <input
                  autoComplete="organization"
                  maxLength={120}
                  aria-invalid={Boolean(errors.name)}
                  {...form.register("name")}
                />
                {errors.name && (
                  <small role="alert">{errors.name.message}</small>
                )}
              </label>
              <label>
                Service category
                <select {...form.register("category")}>
                  {providerCategories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              About your service
              <textarea
                rows={5}
                maxLength={2000}
                placeholder="Tell families what you offer, your experience and how you work."
                aria-invalid={Boolean(errors.description)}
                {...form.register("description")}
              />
              {errors.description && (
                <small role="alert">{errors.description.message}</small>
              )}
            </label>
            <label>
              Contact number
              <input
                type="tel"
                autoComplete="tel"
                maxLength={20}
                placeholder="+91 98765 43210"
                aria-invalid={Boolean(errors.phone)}
                {...form.register("phone")}
              />
              {errors.phone && (
                <small role="alert">{errors.phone.message}</small>
              )}
            </label>
          </section>
          <section className="provider-form-section">
            <h2>Where you work</h2>
            <p>
              Your own coordinates and travel radius help nearby families find
              you.
            </p>
            <PlacePicker
              disabled={save.isPending}
              placeId={form.watch("googlePlaceId")}
              onSelect={(place) => {
                form.setValue("googlePlaceId", place.id, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              onClear={() =>
                form.setValue("googlePlaceId", "", { shouldDirty: true })
              }
            />
            <label>
              Business address
              <textarea
                rows={3}
                maxLength={500}
                autoComplete="street-address"
                aria-invalid={Boolean(errors.address)}
                {...form.register("address")}
              />
              {errors.address && (
                <small role="alert">{errors.address.message}</small>
              )}
            </label>
            <label>
              City & state
              <input
                maxLength={100}
                autoComplete="address-level2"
                placeholder="Jaipur, Rajasthan"
                aria-invalid={Boolean(errors.city)}
                {...form.register("city")}
              />
              {errors.city && <small role="alert">{errors.city.message}</small>}
            </label>
            <div className="provider-field-grid">
              <label>
                Latitude
                <input
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  placeholder="e.g. 26.9124"
                  aria-invalid={Boolean(errors.latitude)}
                  {...form.register("latitude", { valueAsNumber: true })}
                />
                {errors.latitude && (
                  <small role="alert">{errors.latitude.message}</small>
                )}
              </label>
              <label>
                Longitude
                <input
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  placeholder="e.g. 75.7873"
                  aria-invalid={Boolean(errors.longitude)}
                  {...form.register("longitude", { valueAsNumber: true })}
                />
                {errors.longitude && (
                  <small role="alert">{errors.longitude.message}</small>
                )}
              </label>
            </div>
            <label>
              Service radius (km)
              <input
                type="number"
                min={1}
                max={1000}
                step={1}
                aria-invalid={Boolean(errors.serviceRadiusKm)}
                {...form.register("serviceRadiusKm", { valueAsNumber: true })}
              />
              {errors.serviceRadiusKm && (
                <small role="alert">{errors.serviceRadiusKm.message}</small>
              )}
            </label>
          </section>
          <section className="provider-form-section">
            <h2>Availability & work</h2>
            <label>
              Availability note (optional)
              <textarea
                rows={3}
                maxLength={1000}
                placeholder="e.g. Taking enquiries for December. Please call to confirm your date."
                {...form.register("availability")}
              />
              <small className="provider-help">
                This note informs families. It doesn’t reserve dates or accept
                bookings.
              </small>
            </label>
            <label>
              Portfolio image URLs (optional)
              <textarea
                rows={5}
                maxLength={12000}
                placeholder="One HTTPS image URL per line"
                aria-invalid={Boolean(errors.portfolioText)}
                {...form.register("portfolioText")}
              />
              <small className="provider-help">
                Up to 12 images you have permission to share. Use direct HTTPS
                image links.
              </small>
              {errors.portfolioText && (
                <small role="alert">{errors.portfolioText.message}</small>
              )}
            </label>
          </section>
          <section className="provider-form-section">
            <h2>Directory visibility</h2>
            <label className="provider-checkbox">
              <input type="checkbox" {...form.register("published")} />
              <span>
                Publish my profile in the directory
                <small>
                  Your business contact and portfolio will be publicly visible.
                </small>
              </span>
            </label>
            {initial?.hidden && (
              <p className="provider-notice" role="status">
                Your profile is hidden by a platform moderator.{" "}
                {initial.moderationReason ||
                  "Contact platform support before republishing."}
              </p>
            )}
            {save.isError && (
              <div className="ws-form-error" role="alert">
                <p>{apiMessage(save.error)}</p>
                <button
                  className="ws-text-link"
                  type="button"
                  onClick={onReload}
                >
                  Discard & reload
                </button>
              </div>
            )}
            <div className="provider-actions">
              <button
                className="ws-button ws-primary"
                disabled={save.isPending}
              >
                {save.isPending
                  ? "Saving…"
                  : initial
                    ? "Save profile"
                    : "Create service profile"}
              </button>
              {initial?.published && !initial.hidden && (
                <Link className="ws-button" to={"/services/" + initial.id}>
                  View public profile
                </Link>
              )}
            </div>
          </section>
        </fieldset>
      </form>
      <aside className="provider-account-aside">
        <Icon name="store" />
        <h2>Before publishing your profile</h2>
        <p>
          Describe what you do, where you work and how a family can reach you.
        </p>
        <ul>
          <li>Keep your contact details up to date.</li>
          <li>Share your own work in your portfolio.</li>
          <li>Confirm availability and prices directly.</li>
        </ul>
        {initial && (
          <p className="provider-publication-status">
            {initial.hidden
              ? "Hidden by moderator"
              : initial.published
                ? "Published in the directory"
                : "Draft profile"}
          </p>
        )}
      </aside>
    </div>
  );
}
