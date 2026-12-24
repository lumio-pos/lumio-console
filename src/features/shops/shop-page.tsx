import { ArrowLeftIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptySearch from "../../assets/empty-search.svg";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { ButtonLink } from "../../components/ui/button/button-link.tsx";
import { SubscriptionState } from "../../components/subscription-state.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { useGetPlatformTenant } from "../../lib/api/generated/endpoints.ts";
import styles from "./shop-page.module.css";
import { ShopOutlets } from "./shop-outlets.tsx";
import { ShopOwners } from "./shop-owners.tsx";
import { ShopSubscription } from "./shop-subscription.tsx";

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
const notFoundMessages = defineMessages({
  title: {
    id: "shops.shop.notFound.title",
    defaultMessage: "Toko ini tidak ditemukan",
  },
  description: {
    id: "shops.shop.notFound.description",
    defaultMessage: "Alamatnya salah, atau data tokonya sudah dihapus.",
  },
  list: {
    id: "shops.shop.notFound.list",
    defaultMessage: "Ke daftar toko",
  },
});

type ShopPageProps = {
  tenantId: string;
  /** What a person can do with the shop, in the header. */
  action?: ReactNode;
  invoices: ReactNode;
};

export function ShopPage({ tenantId, action, invoices }: ShopPageProps) {
  const intl = useIntl();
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
        action={shop && action}
        badge={
          shop && <SubscriptionState state={shop.subscription.status.state} />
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
      <LoadedContent
        query={query}
        failureTitle={intl.formatMessage(failedMessage)}
        pending={<Spinner />}
      >
        {({ result: { subscription, owners, outlets } }) => (
          <div className={styles.columns}>
            <div className={styles.column}>
              <ShopSubscription subscription={subscription} />
              {invoices}
            </div>
            <div className={styles.column}>
              <ShopOwners owners={owners} />
              <ShopOutlets outlets={outlets} />
            </div>
          </div>
        )}
      </LoadedContent>
    </Page>
  );
}

function BackToShops() {
  return (
    <ButtonLink
      to="/shops"
      variant="ghost"
      size="small"
      icon={<ArrowLeftIcon />}
    >
      <FormattedMessage {...titleMessage} />
    </ButtonLink>
  );
}

function ShopNotFound() {
  const intl = useIntl();
  const title = intl.formatMessage(notFoundMessages.title);
  return (
    <Page
      documentTitle={intl.formatMessage(messages.documentTitle, {
        shop: title,
      })}
    >
      <div>
        <BackToShops />
      </div>
      <StateCard
        illustration={emptySearch}
        title={title}
        action={
          <ButtonLink to="/shops">
            <FormattedMessage {...notFoundMessages.list} />
          </ButtonLink>
        }
      >
        <FormattedMessage {...notFoundMessages.description} />
      </StateCard>
    </Page>
  );
}
