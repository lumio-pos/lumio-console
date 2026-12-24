import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "../../features/auth/session.ts";
import { LogPage } from "../../features/log/log-page.tsx";
import { LogSearch } from "../../features/log/log-search.ts";

export const Route = createFileRoute("/_signed-in/log")({
  validateSearch: LogSearch,
  component: LogRoute,
});

function LogRoute() {
  return <LogPage isOwner={useSession()?.role.isOwner === true} />;
}
