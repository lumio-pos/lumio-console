import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";
import { useSession } from "../../features/auth/session.ts";
import { StaffPage } from "../../features/staff/staff-page.tsx";
import { StaffSearch } from "../../features/staff/staff-search.ts";

export const Route = createFileRoute("/_signed-in/staff")({
  validateSearch: StaffSearch,
  search: { middlewares: [stripSearchParams(v.getDefaults(StaffSearch))] },
  component: StaffRoute,
});

function StaffRoute() {
  return <StaffPage ownId={useSession()?.staffId} />;
}
