import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "../../features/auth/session.ts";
import { ShopInvoices } from "../../features/invoices/shop-invoices.tsx";
import { canReadLog } from "../../features/log/can-read-log.ts";
import { ShopLogLink } from "../../features/log/shop-log-link.tsx";
import { ShopPage } from "../../features/shops/shop-page.tsx";
import { ShopTills } from "../../features/support/shop-tills.tsx";
import { SupportAccessCard } from "../../features/support/support-access-card.tsx";
import { getGetPlatformTenantQueryOptions } from "../../lib/api/generated/endpoints.ts";
import { parseTenantId } from "./-tenant-id.ts";

export const Route = createFileRoute("/_signed-in/shops/$tenantId")({
  params: { parse: parseTenantId },
  // The page then opens with the name of the shop, which takes the focus.
  loader: ({ context: { queryClient }, params: { tenantId } }) =>
    queryClient.prefetchQuery(getGetPlatformTenantQueryOptions(tenantId)),
  component: ShopRoute,
});

function ShopRoute() {
  const { tenantId } = Route.useParams();
  const session = useSession();
  const permissions = session?.permissions ?? [];
  const canAsk = permissions.includes("support-access.request");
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
      tills={(shop) =>
        permissions.includes("tills.view") && (
          <ShopTills shop={shop} canAsk={canAsk} />
        )
      }
      supportAccess={(shop) => canAsk && <SupportAccessCard shop={shop} />}
    />
  );
}
