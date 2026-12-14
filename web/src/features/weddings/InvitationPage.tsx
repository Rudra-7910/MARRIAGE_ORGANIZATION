import { GuestAccessForm } from "./GuestAccessForm";
import { apiMessage } from "../../lib/api";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { needsSetup, signedOut } from "../../lib/weddings";
import type { Workspace } from "../../lib/weddings";
import { getInvitation } from "../../lib/invitations";
import { InvitationEditor } from "./InvitationEditor";

export function InvitationPage({
  userId,
  data,
}: {
  userId: string;
  data: Workspace;
}) {
  const { guestId = "" } = useParams();
  const query = useQuery({
    queryKey: ["invitation", userId, guestId],
    queryFn: () => getInvitation(guestId),
    staleTime: 0,
    refetchOnWindowFocus: false,
    // Refresh configuration after a server restart without resetting the typed note.
    refetchInterval: (current) => {
      const invitation = current.state.data;
      if (
        invitation?.emailConfigured === false ||
        invitation?.guest.status === "sending"
      )
        return 3000;
      return false;
    },
  });
  if (signedOut(query.error)) return <Navigate to="/login" replace />;
  if (needsSetup(query.error)) return <Navigate to="/app/setup" replace />;
  if (query.isPending) return <p role="status">Opening your invitation…</p>;
  if (query.isError)
    return (
      <div className="invite-empty">
        <h1>Couldn’t open this invitation</h1>
        <p role="alert">{apiMessage(query.error)}</p>
        <button className="ws-button" onClick={() => query.refetch()}>
          Try again
        </button>
        <Link className="ws-button" to="/app/guests">
          Back to guests
        </Link>
      </div>
    );
  return (
    <>
      {query.data.access && (
        <GuestAccessForm
          key={guestId}
          userId={userId}
          guestId={guestId}
          access={query.data.access}
        />
      )}
      <InvitationEditor
        key={guestId}
        draft={query.data}
        data={data}
        userId={userId}
        onReload={() => query.refetch()}
      />
    </>
  );
}
