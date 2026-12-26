import { ArrowLeftIcon, CalendarBlankIcon } from "@phosphor-icons/react";
import { getRouteApi } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import profileLocked from "../../assets/status-profile-locked.svg";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { focusContent, Page } from "../../components/layout/page.tsx";
import { ShopNotFound } from "../../components/layout/shop-not-found.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { ButtonLink } from "../../components/ui/button/button-link.tsx";
import { Select } from "../../components/ui/select/select.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import { TabLink, Tabs } from "../../components/ui/tabs/tabs.tsx";
import {
  useGetPlatformSupportAccess,
  useGetPlatformTenant,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformSupportAccess,
  PlatformTenantDetail,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatMoment, inSentence } from "./moment.ts";
import { SalesPeriod, type SalesSearch } from "./sales-search.ts";
import styles from "./sales-page.module.css";
import { SupportFailedOperations } from "./support-failed-operations.tsx";
import { SupportSales } from "./support-sales.tsx";
import { formatTimeLeft, useMinutesLeft } from "./time-left.ts";

const messages = defineMessages({
  // Until the name of the shop is known.
  shop: { id: "support.sales.shop", defaultMessage: "Toko" },
  failed: {
    id: "support.sales.failed",
    defaultMessage: "Penjualan toko ini belum bisa dibuka",
  },
  readOnly: {
    id: "support.sales.readOnly",
    defaultMessage:
      "Hanya baca. Pemilik toko melihat setiap halaman yang kamu buka.",
  },
  views: { id: "support.sales.views", defaultMessage: "Yang dibuka" },
  salesView: { id: "support.sales.view.sales", defaultMessage: "Penjualan" },
  failedView: {
    id: "support.sales.view.failed",
    defaultMessage: "Operasi gagal",
  },
  outlet: { id: "support.sales.outlet", defaultMessage: "Outlet" },
  allOutlets: {
    id: "support.sales.outlet.all",
    defaultMessage: "Semua outlet",
  },
  period: { id: "support.sales.period", defaultMessage: "Tanggal" },
  closedTitle: {
    id: "support.sales.closed.title",
    defaultMessage: "Penjualan toko ini tertutup",
  },
  closed: {
    id: "support.sales.closed",
    defaultMessage:
      "Minta akses atau lihat jawaban pemilik toko di halaman tokonya.",
  },
  endedTitle: {
    id: "support.sales.ended.title",
    defaultMessage: "Akses sudah berakhir",
  },
  toShop: {
    id: "support.sales.toShop",
    defaultMessage: "Kembali ke toko",
  },
});
const titleMessages = defineMessages<{
  title: { shop: string };
  documentTitle: { shop: string };
}>({
  title: { id: "support.sales.title", defaultMessage: "Penjualan {shop}" },
  documentTitle: {
    id: "support.sales.documentTitle",
    defaultMessage: "Penjualan {shop} · Lumio Console",
  },
});
const periodMessages = defineMessages({
  today: { id: "support.sales.period.today", defaultMessage: "Hari ini" },
  yesterday: {
    id: "support.sales.period.yesterday",
    defaultMessage: "Kemarin",
  },
  week: { id: "support.sales.period.week", defaultMessage: "7 hari terakhir" },
  month: {
    id: "support.sales.period.month",
    defaultMessage: "30 hari terakhir",
  },
});
const accessMessage = defineMessage<{ time: string }>({
  id: "support.sales.access",
  defaultMessage: "Akses dukungan, sisa {time}",
});
const endedByShopMessage = defineMessage<{ shop: string; time: string }>({
  id: "support.sales.ended.byShop",
  defaultMessage:
    "{shop} mengakhirinya {time}. Yang sudah kamu buka tetap tercatat.",
});
const endedByTimeMessage = defineMessage<{ time: string }>({
  id: "support.sales.ended.byTime",
  defaultMessage:
    "Waktu 24 jam habis {time}. Yang sudah kamu buka tetap tercatat.",
});

const route = getRouteApi("/_signed-in/shops/$tenantId_/sales");

/**
 * What a shop shows to Support while it allows it. Everything here is read
 * only, and every read is an entry in the log of the shop.
 */
export function SalesPage({ tenantId }: { tenantId: string }) {
  const intl = useIntl();
  const shopQuery = useGetPlatformTenant(tenantId);
  const accessQuery = useGetPlatformSupportAccess(tenantId);
  if (shopQuery.error?.hasCode("E-700011")) return <ShopNotFound />;

  const name = shopQuery.data?.result.name ?? intl.formatMessage(messages.shop);

  return (
    <Page
      documentTitle={intl.formatMessage(titleMessages.documentTitle, {
        shop: name,
      })}
    >
      <PageHeader
        back={
          <ButtonLink
            to="/shops/$tenantId"
            params={{ tenantId }}
            variant="ghost"
            size="small"
            icon={<ArrowLeftIcon />}
          >
            {name}
          </ButtonLink>
        }
        title={intl.formatMessage(titleMessages.title, { shop: name })}
      />
      <LoadedContent
        query={shopQuery}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<Spinner />}
      >
        {({ result: shop }) => (
          <LoadedContent
            query={accessQuery}
            failureTitle={intl.formatMessage(messages.failed)}
            pending={<Spinner />}
          >
            {({ result: access }) => <ShopSales shop={shop} access={access} />}
          </LoadedContent>
        )}
      </LoadedContent>
    </Page>
  );
}

type ShopSalesProps = {
  shop: PlatformTenantDetail;
  access: PlatformSupportAccess | null;
};

function ShopSales({ shop, access }: ShopSalesProps) {
  const intl = useIntl();
  if (access?.state === "running" && access.expiresAt !== null) {
    return <OpenSales shop={shop} expiresAt={access.expiresAt} />;
  }
  return access?.state === "ended" ? (
    <Closed tenantId={shop.id} title={intl.formatMessage(messages.endedTitle)}>
      <EndReason shopName={shop.name} access={access} />
    </Closed>
  ) : (
    <Closed tenantId={shop.id} title={intl.formatMessage(messages.closedTitle)}>
      <FormattedMessage {...messages.closed} />
    </Closed>
  );
}

type OpenSalesProps = { shop: PlatformTenantDetail; expiresAt: string };

function OpenSales({ shop, expiresAt }: OpenSalesProps) {
  const intl = useIntl();
  const { view, outletId, period } = route.useSearch();
  const navigate = route.useNavigate();
  const outlet = shop.outlets.find(({ id }) => id === outletId);

  function change(next: Partial<SalesSearch>) {
    void navigate({
      search: (last) => ({ ...last, ...next }),
      replace: true,
      resetScroll: false,
    });
  }

  return (
    <>
      <AccessBanner tenantId={shop.id} expiresAt={expiresAt} />
      <div className={styles.toolbar}>
        <Tabs label={intl.formatMessage(messages.views)}>
          {(["sales", "failed"] as const).map((tab) => (
            <TabLink
              key={tab}
              from="/shops/$tenantId/sales"
              to="."
              search={(last) => ({ ...last, view: tab })}
              isSelected={view === tab}
            >
              <FormattedMessage
                {...(tab === "sales"
                  ? messages.salesView
                  : messages.failedView)}
              />
            </TabLink>
          ))}
        </Tabs>
        <div className={styles.filters}>
          <div className={styles.outlet}>
            <Select
              label={intl.formatMessage(messages.outlet)}
              options={[
                { value: "", name: intl.formatMessage(messages.allOutlets) },
                ...shop.outlets.map(({ id, name }) => ({
                  value: id,
                  name,
                })),
              ]}
              value={outlet?.id ?? ""}
              onChange={(id) => change({ outletId: id || undefined })}
            />
          </div>
          {view === "sales" && (
            <div className={styles.period}>
              <Select
                label={intl.formatMessage(messages.period)}
                icon={<CalendarBlankIcon />}
                options={SalesPeriod.options.map((value) => ({
                  value,
                  name: intl.formatMessage(periodMessages[value]),
                }))}
                value={period}
                onChange={(value) => change({ period: value })}
              />
            </div>
          )}
        </div>
      </div>
      {view === "sales" ? (
        <SupportSales
          // New at each choice, which fixes the days that are asked for.
          key={`${period} ${outlet?.id ?? ""}`}
          tenantId={shop.id}
          outlets={shop.outlets}
          outletId={outlet?.id}
          period={period}
        />
      ) : (
        <SupportFailedOperations tenantId={shop.id} outletId={outlet?.id} />
      )}
    </>
  );
}

type AccessBannerProps = { tenantId: string; expiresAt: string };

function AccessBanner({ tenantId, expiresAt }: AccessBannerProps) {
  const intl = useIntl();
  const minutesLeft = useMinutesLeft(tenantId, expiresAt);
  return (
    <StatusBanner
      tone="neutral"
      title={intl.formatMessage(accessMessage, {
        time: formatTimeLeft(intl, minutesLeft),
      })}
      isAlert={false}
    >
      <FormattedMessage {...messages.readOnly} />
    </StatusBanner>
  );
}

type EndReasonProps = { shopName: string; access: PlatformSupportAccess };

function EndReason({ shopName, access }: EndReasonProps) {
  const intl = useIntl();
  const { endedByShopAt, expiresAt, requestedAt } = access;
  if (endedByShopAt !== null) {
    return (
      <FormattedMessage
        {...endedByShopMessage}
        values={{
          shop: shopName,
          time: inSentence(formatMoment(intl, endedByShopAt)),
        }}
      />
    );
  }
  return (
    <FormattedMessage
      {...endedByTimeMessage}
      values={{
        time: inSentence(formatMoment(intl, expiresAt ?? requestedAt)),
      }}
    />
  );
}

type ClosedProps = { tenantId: string; title: string; children: ReactNode };

/** Takes the place of the sales, also when the access ends in front of them. */
function Closed({ tenantId, title, children }: ClosedProps) {
  // What had the focus went away with the sales.
  useEffect(() => {
    if (document.activeElement === document.body) focusContent();
  }, []);
  return (
    <div role="alert">
      <StateCard
        illustration={profileLocked}
        title={title}
        headingLevel={2}
        action={
          <ButtonLink
            to="/shops/$tenantId"
            params={{ tenantId }}
            variant="secondary"
          >
            <FormattedMessage {...messages.toShop} />
          </ButtonLink>
        }
      >
        {children}
      </StateCard>
    </div>
  );
}
