import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiMessage } from "../../lib/api";
import {
  getProviderModeration,
  moderateProviderContent,
} from "../../lib/providers";

export function ProviderModeration({ userId }: { userId: string }) {
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: ["provider-moderation", userId],
    queryFn: ({ signal }) => getProviderModeration(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const mutation = useMutation({
    mutationFn: (values: {
      kind: "providers" | "reviews";
      id: string;
      hidden: boolean;
      reason: string;
    }) =>
      moderateProviderContent(values.kind, values.id, {
        hidden: values.hidden,
        reason: values.reason,
      }),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["provider-moderation", userId] }),
        cache.invalidateQueries({ queryKey: ["provider-directory"] }),
        cache.invalidateQueries({ queryKey: ["provider"] }),
        cache.invalidateQueries({ queryKey: ["my-provider"] }),
      ]);
    },
  });
  return (
    <section className="provider-moderation">
      <div className="dash-page-heading">
        <div>
          <h2>Platform moderation</h2>
          <p>
            Visibility controls for explicitly authorized platform moderators.
          </p>
        </div>
      </div>
      {query.isPending ? (
        <p role="status">Opening moderation…</p>
      ) : query.isError ? (
        <div role="alert">
          <p>{apiMessage(query.error)}</p>
          <button className="ws-button" onClick={() => query.refetch()}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {!query.data.providers.length && !query.data.reviews.length && (
            <p>No provider profiles or reviews to moderate.</p>
          )}
          {(["providers", "reviews"] as const).map((kind) => (
            <section className="provider-moderation-group" key={kind}>
              <h3>
                {kind === "providers" ? "Provider profiles" : "Service reviews"}
              </h3>
              {query.data[kind].map((item) => (
                <form
                  key={item.id + String(item.hidden) + item.moderationReason}
                  className="provider-moderation-item"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const values = new FormData(event.currentTarget);
                    mutation.mutate({
                      kind,
                      id: item.id,
                      hidden: values.get("hidden") === "on",
                      reason: String(values.get("reason") || ""),
                    });
                  }}
                >
                  <div>
                    <strong>
                      {"name" in item ? item.name : item.rating + " / 5"}
                    </strong>
                    <p>
                      {"description" in item ? item.description : item.text}
                    </p>
                  </div>
                  <label className="provider-checkbox">
                    <input
                      type="checkbox"
                      name="hidden"
                      defaultChecked={item.hidden}
                      disabled={mutation.isPending}
                    />
                    <span>Hidden from public view</span>
                  </label>
                  <label>
                    Reason
                    <input
                      name="reason"
                      maxLength={500}
                      defaultValue={item.moderationReason || ""}
                      disabled={mutation.isPending}
                    />
                  </label>
                  <button className="ws-button" disabled={mutation.isPending}>
                    Save visibility
                  </button>
                </form>
              ))}
            </section>
          ))}
        </>
      )}
      {mutation.isError && (
        <p role="alert" className="ws-form-error">
          {apiMessage(mutation.error)}
        </p>
      )}
      {mutation.isSuccess && (
        <p role="status" className="provider-success">
          Visibility updated.
        </p>
      )}
    </section>
  );
}
