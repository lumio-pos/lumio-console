import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { defineMessage } from "react-intl";
import * as v from "valibot";
import { NoAccessPage } from "../../components/layout/no-access-page.tsx";
import { useSession } from "../../features/auth/session.ts";
import { SalesPage } from "../../features/support/sales-page.tsx";
import { SalesSearch } from "../../features/support/sales-search.ts";
import { navigation } from "../-navigation.ts";
import { parseTenantId } from "./-tenant-id.ts";

const nameMessage = defineMessage({
  id: "app.navigation.shopSales",
  defaultMessage: "Penjualan toko",
});

// Without a loader: a read of the sales is an entry in the log of the shop, so
// only a page that somebody opened may ask for them.
export const Route = createFileRoute("/_signed-in/shops/$tenantId_/sales")({
  params: { parse: parseTenantId },
  validateSearch: SalesSearch,
  search: { middlewares: [stripSearchParams(v.getDefaults(SalesSearch))] },
  component: ShopSalesRoute,
});

function ShopSalesRoute() {
  const { tenantId } = Route.useParams();
  const session = useSession();
  if (!session) return null;
  return session.permissions.includes("support-access.request") ? (
    <SalesPage tenantId={tenantId} />
  ) : (
    <NoAccessPage name={nameMessage} home={navigation[0]} />
  );
}
