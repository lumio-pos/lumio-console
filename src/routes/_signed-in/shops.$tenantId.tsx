import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";
import { useSession } from "../../features/auth/session.ts";
import { ShopInvoices } from "../../features/invoices/shop-invoices.tsx";
import { canReadLog } from "../../features/log/can-read-log.ts";
import { ShopLogLink } from "../../features/log/shop-log-link.tsx";
import { ShopPage } from "../../features/shops/shop-page.tsx";
import { getGetPlatformTenantQueryOptions } from "../../lib/api/generated/endpoints.ts";

const Uuid = v.pipe(v.string(), v.uuid());

export const Route = createFileRoute("/_signed-in/shops/$tenantId")({
  params: {
    // Anything else is an address without a page. It must not get into the path
    // of a request, where ".." would lead to another operation.
    parse: ({ tenantId }) => (v.is(Uuid, tenantId) ? { tenantId } : false),
  },
  // The page then opens with the name of the shop, which takes the focus.
  loader: ({ context: { queryClient }, params: { tenantId } }) =>
    queryClient.prefetchQuery(getGetPlatformTenantQueryOptions(tenantId)),
  component: ShopRoute,
});

function ShopRoute() {
  const { tenantId } = Route.useParams();
  const session = useSession();
  const permissions = session?.permissions ?? [];
  return (
    <ShopPage
      tenantId={tenantId}
      isOwner={session?.role.isOwner === true}
      canExtend={
        permissions.includes("invoices.view") &&
        permissions.includes("tenants.extend")
      }
      action={
        session && canReadLog(session) && <ShopLogLink tenantId={tenantId} />
      }
      invoices={
        <ShopInvoices
          tenantId={tenantId}
          canView={permissions.includes("invoices.view")}
          canMarkPaid={permissions.includes("invoices.mark-paid")}
        />
      }
    />
  );
}
