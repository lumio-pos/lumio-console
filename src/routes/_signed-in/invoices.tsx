import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";
import { useSession } from "../../features/auth/session.ts";
import { InvoicesPage } from "../../features/invoices/invoices-page.tsx";
import { InvoicesSearch } from "../../features/invoices/invoices-search.ts";

// Without a loader, which would ask the API before the frame has checked the
// role.
export const Route = createFileRoute("/_signed-in/invoices")({
  validateSearch: InvoicesSearch,
  search: { middlewares: [stripSearchParams(v.getDefaults(InvoicesSearch))] },
  component: InvoicesRoute,
});

function InvoicesRoute() {
  const session = useSession();
  if (!session) return null;
  return (
    <InvoicesPage
      canMarkPaid={session.permissions.includes("invoices.mark-paid")}
    />
  );
}
