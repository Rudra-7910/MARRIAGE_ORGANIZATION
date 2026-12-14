import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Brand } from "../../components/ui/Brand";
import { apiMessage } from "../../lib/api";
import type { AuthUser } from "../../lib/api";
import { getMyProvider } from "../../lib/providers";
import { ProviderProfileForm } from "./ProviderProfileForm";
import { ProviderModeration } from "./ProviderModeration";

export function ProviderAccountPage({ user }: { user: AuthUser }) {
  const query = useQuery({
    queryKey: ["my-provider", user.id],
    queryFn: ({ signal }) => getMyProvider(signal),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  return (
    <div className="provider-public-page">
      <header className="provider-site-header">
        <Brand />
        <div className="provider-header-links">
          <Link className="ws-text-link" to="/services">
            Browse services
          </Link>
          <Link className="ws-button" to="/app/setup">
            Your wedding
          </Link>
        </div>
      </header>
      <main className="provider-account provider-public-main">
        <div className="dash-page-heading">
          <div>
            <h1>Your service profile</h1>
            <p>Introduce your work. Let families contact you directly.</p>
          </div>
          <span className="provider-account-user">{user.name}</span>
        </div>
        {query.isPending ? (
          <div className="provider-state" role="status">
            Opening your service profile…
          </div>
        ) : query.isError ? (
          <div className="provider-state" role="alert">
            <h2>Couldn’t open your profile</h2>
            <p>{apiMessage(query.error)}</p>
            <button className="ws-button" onClick={() => query.refetch()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <ProviderProfileForm
              key={query.data.profile?.version ?? "new"}
              initial={query.data.profile}
              userId={user.id}
              onReload={() => query.refetch()}
            />
            {query.data.canModerate && <ProviderModeration userId={user.id} />}
          </>
        )}
      </main>
    </div>
  );
}
