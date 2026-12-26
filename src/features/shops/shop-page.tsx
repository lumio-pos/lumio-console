import { type ReactNode, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import {
  BackToShops,
  ShopNotFound,
} from "../../components/layout/shop-not-found.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { SubscriptionState } from "../../components/subscription-state.tsx";
import { RowMenu } from "../../components/ui/menu/row-menu.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { useGetPlatformTenant } from "../../lib/api/generated/endpoints.ts";
import type { PlatformTenantDetail } from "../../lib/api/generated/model/index.valibot.ts";
import { ExtendShop } from "./extend-shop.tsx";
import styles from "./shop-page.module.css";
import { ShopOutlets } from "./shop-outlets.tsx";
import { ShopOwners } from "./shop-owners.tsx";
import { ShopSubscription } from "./shop-subscription.tsx";
import { SuspensionBanner } from "./suspension-banner.tsx";
import { SuspensionDialog } from "./suspension-dialog.tsx";

const messages = defineMessages<{
  documentTitle: { shop: string };
  createdAt: { date: Date };
}>({
  documentTitle: {
    id: "shops.shop.documentTitle",
    defaultMessage: "{shop} · Lumio Console",
  },
  createdAt: {
    id: "shops.shop.createdAt",
    defaultMessage: "Terdaftar {date, date, medium}",
  },
});
const titleMessage = defineMessage({
  id: "shops.shop.title",
  defaultMessage: "Toko",
});
const failedMessage = defineMessage({
  id: "shops.shop.failed",
  defaultMessage: "Toko ini belum bisa dibuka",
});
const menuMessages = defineMessages({
  suspend: { id: "shops.shop.suspend", defaultMessage: "Bekukan toko" },
  unsuspend: { id: "shops.shop.unsuspend", defaultMessage: "Aktifkan lagi" },
});

type ShopPageProps = {
  tenantId: string;
  /** Suspends a shop, and extends it without a limit. */
  isOwner: boolean;
  canExtend: boolean;
  /** What else a person can do with the shop, in the header. */
  action?: ReactNode;
  invoices: ReactNode;
  tills?: (shop: PlatformTenantDetail) => ReactNode;
  /** Whether the person may read the sales of the shop. */
  supportAccess?: (shop: PlatformTenantDetail) => ReactNode;
};

export function ShopPage({
  tenantId,
  isOwner,
  canExtend,
  action,
  invoices,
  tills,
  supportAccess,
}: ShopPageProps) {
  const intl = useIntl();
  const [isSuspending, setIsSuspending] = useState(false);
  // The loader of the route has just read it, or has failed to.
  const query = useGetPlatformTenant(tenantId, {
    query: { refetchOnMount: false, retryOnMount: false },
  });
  if (query.error?.hasCode("E-700011")) return <ShopNotFound />;

  const shop = query.data?.result;
  // Without an answer there is no name yet.
  const title = shop?.name ?? intl.formatMessage(titleMessage);
  return (
    <Page
      documentTitle={intl.formatMessage(messages.documentTitle, {
        shop: title,
      })}
    >
      <PageHeader
        back={<BackToShops />}
        title={title}
        action={
          shop && (
            <div className={styles.actions}>
              {action}
              {isOwner && (
                <RowMenu
                  name={shop.name}
                  variant="secondary"
                  actions={[
                    {
                      id: "suspension",
                      label: intl.formatMessage(
                        menuMessages[shop.suspension ? "unsuspend" : "suspend"],
                      ),
                      onAction: () => setIsSuspending(true),
                    },
                  ]}
                />
              )}
            </div>
          )
        }
        badge={
          shop && (
            <SubscriptionState
              state={shop.subscription.status.state}
              isSuspended={Boolean(shop.suspension)}
            />
          )
        }
        subtitle={
          shop && (
            <FormattedMessage
              {...messages.createdAt}
              values={{ date: new Date(shop.createdAt) }}
            />
          )
        }
      />
      {shop?.suspension && (
        <SuspensionBanner
          suspension={shop.suspension}
          onEnd={isOwner ? () => setIsSuspending(true) : undefined}
        />
      )}
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(failedMessage)}
        pending={<Spinner />}
      >
        {({ result }) => (
          <div className={styles.columns}>
            <div className={styles.column}>
              <ShopSubscription
                shop={result}
                action={
                  <ExtendShop
                    shop={result}
                    isOwner={isOwner}
                    canExtend={canExtend}
                  />
                }
              />
              {invoices}
              {tills?.(result)}
            </div>
            <div className={styles.column}>
              {supportAccess?.(result)}
              <ShopOwners owners={result.owners} />
              <ShopOutlets outlets={result.outlets} />
            </div>
          </div>
        )}
      </LoadedContent>
      {shop && isSuspending && (
        <SuspensionDialog shop={shop} onClose={() => setIsSuspending(false)} />
      )}
    </Page>
  );
}
