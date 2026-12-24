import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptySearch from "../../assets/empty-search.svg";
import paymentSuccess from "../../assets/payment-success.svg";
import { LastPageRedirect } from "../../components/last-page-redirect.tsx";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { RowCount, Toolbar } from "../../components/layout/toolbar.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { SearchField } from "../../components/ui/search-field/search-field.tsx";
import { TabLink, Tabs } from "../../components/ui/tabs/tabs.tsx";
import { useListPlatformInvoices } from "../../lib/api/generated/endpoints.ts";
import type { PlatformInvoice } from "../../lib/api/generated/model/index.valibot.ts";
import { keepRows, PAGE_SIZE } from "../../lib/paged-list.ts";
import styles from "./invoices-page.module.css";
import { InvoicesView } from "./invoices-search.ts";
import { InvoicesTable } from "./invoices-table.tsx";
import { MarkPaidDialog } from "./mark-paid-dialog.tsx";

const messages = defineMessages({
  documentTitle: {
    id: "invoices.list.documentTitle",
    defaultMessage: "Tagihan · Lumio Console",
  },
  title: { id: "invoices.list.title", defaultMessage: "Tagihan" },
  subtitle: {
    id: "invoices.list.subtitle",
    defaultMessage:
      "Cocokkan transfer di rekening koran, lalu tandai tagihannya lunas.",
  },
  views: { id: "invoices.list.views", defaultMessage: "Status tagihan" },
  search: {
    id: "invoices.list.search",
    defaultMessage: "Cari nomor tagihan atau toko",
  },
  clearSearch: {
    id: "invoices.list.clearSearch",
    defaultMessage: "Hapus pencarian",
  },
  failed: {
    id: "invoices.list.failed",
    defaultMessage: "Daftar tagihan belum bisa dibuka",
  },
  notFound: {
    id: "invoices.list.notFound",
    defaultMessage: "Tagihan tidak ditemukan",
  },
  issued: {
    id: "invoices.list.issued",
    defaultMessage:
      "Tagihan baru terbit 14 hari sebelum masa coba atau masa aktif toko selesai.",
  },
  marked: {
    id: "invoices.list.marked",
    defaultMessage: "Tagihan muncul di sini setelah ditandai lunas.",
  },
});
/** For a role that only reads. */
const orderMessages = defineMessages({
  dueAt: {
    id: "invoices.list.order.earliest",
    defaultMessage: "Tagihan semua toko, yang paling dulu jatuh tempo di atas.",
  },
  "-paidAt": {
    id: "invoices.list.order.lastPaid",
    defaultMessage: "Tagihan semua toko, yang terakhir dibayar di atas.",
  },
  "-dueAt": {
    id: "invoices.list.order.latest",
    defaultMessage: "Tagihan semua toko, yang terakhir jatuh tempo di atas.",
  },
});
/** The open ones are a list of work, the others a history. */
const sorts = { open: "dueAt", paid: "-paidAt", all: "-dueAt" } as const;
const viewMessages = defineMessages({
  open: { id: "invoices.list.open", defaultMessage: "Belum dibayar" },
  paid: { id: "invoices.list.paid", defaultMessage: "Lunas" },
  all: { id: "invoices.list.all", defaultMessage: "Semua" },
});
const emptyMessages = defineMessages({
  open: {
    id: "invoices.list.empty.open",
    defaultMessage: "Semua tagihan sudah lunas",
  },
  paid: {
    id: "invoices.list.empty.paid",
    defaultMessage: "Belum ada tagihan yang lunas",
  },
  all: { id: "invoices.list.empty.all", defaultMessage: "Belum ada tagihan" },
});
type SearchValues = { search: string };
const notFoundMessages = defineMessages<{
  open: SearchValues;
  paid: SearchValues;
  all: SearchValues;
}>({
  open: {
    id: "invoices.list.notFound.open",
    defaultMessage:
      "Tidak ada tagihan belum dibayar yang cocok dengan “{search}”.",
  },
  paid: {
    id: "invoices.list.notFound.paid",
    defaultMessage: "Tidak ada tagihan lunas yang cocok dengan “{search}”.",
  },
  all: {
    id: "invoices.list.notFound.all",
    defaultMessage: "Tidak ada tagihan yang cocok dengan “{search}”.",
  },
});
const countMessage = defineMessage<{ total: number }>({
  id: "invoices.list.count",
  defaultMessage: "{total, number} tagihan",
});

const route = getRouteApi("/_signed-in/invoices");

type InvoicesPageProps = { canMarkPaid: boolean };

export function InvoicesPage({ canMarkPaid }: InvoicesPageProps) {
  const intl = useIntl();
  const { search, page, status: view } = route.useSearch();
  const navigate = route.useNavigate();
  const [paying, setPaying] = useState<PlatformInvoice | null>(null);
  const sort = sorts[view];
  const invoices = useListPlatformInvoices(
    {
      status: view === "all" ? undefined : view,
      search,
      page,
      pageSize: PAGE_SIZE,
      sort,
    },
    {
      query: {
        // The rows of another view do not fit in the columns of this one.
        placeholderData: (last) =>
          last?.result.every(({ status }) => view === "all" || status === view)
            ? keepRows(last)
            : undefined,
      },
    },
  );
  const total = invoices.data?.meta.total ?? 0;
  const count = intl.formatMessage(countMessage, { total });

  const onMarkPaid = canMarkPaid ? setPaying : undefined;

  /** Another search starts at its first page. */
  function changeSearch(text: string) {
    void navigate({
      search: (last) => ({ ...last, search: text, page: undefined }),
      replace: true,
      resetScroll: false,
    });
  }

  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(
          canMarkPaid ? messages.subtitle : orderMessages[sort],
        )}
      />
      <Toolbar>
        <Tabs label={intl.formatMessage(messages.views)}>
          {InvoicesView.options.map((option) => (
            <TabLink
              key={option}
              to="/invoices"
              search={{ status: option, search }}
              resetScroll={false}
              isSelected={option === view}
            >
              <FormattedMessage {...viewMessages[option]} />
            </TabLink>
          ))}
        </Tabs>
        <RowCount>{invoices.data && count}</RowCount>
        <div className={styles.search}>
          <SearchField
            label={intl.formatMessage(messages.search)}
            value={search}
            onSearch={changeSearch}
          />
        </div>
      </Toolbar>
      <LoadedContent
        query={invoices}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<InvoicesTable view={view} onMarkPaid={onMarkPaid} />}
      >
        {({ result }) => {
          if (result.length > 0) {
            return (
              <InvoicesTable
                view={view}
                invoices={result}
                isOutdated={invoices.isPlaceholderData}
                onMarkPaid={onMarkPaid}
                pagination={{
                  page,
                  total,
                  count,
                  onPageChange: (next) =>
                    void navigate({
                      search: (last) => ({ ...last, page: next }),
                    }),
                }}
              />
            );
          }
          if (total > 0) return <LastPageRedirect total={total} />;
          if (search !== "") {
            return (
              <NoInvoiceFound
                view={view}
                search={search}
                onClear={() => changeSearch("")}
              />
            );
          }
          return (
            <StateCard
              illustration={paymentSuccess}
              title={intl.formatMessage(emptyMessages[view])}
              headingLevel={2}
            >
              <FormattedMessage
                {...(view === "paid" ? messages.marked : messages.issued)}
              />
            </StateCard>
          );
        }}
      </LoadedContent>
      {/* Not in the list, which is read again while the dialog is open. */}
      {paying && (
        <MarkPaidDialog invoice={paying} onClose={() => setPaying(null)} />
      )}
    </Page>
  );
}

type NoInvoiceFoundProps = {
  view: InvoicesView;
  search: string;
  onClear: () => void;
};

function NoInvoiceFound({ view, search, onClear }: NoInvoiceFoundProps) {
  const intl = useIntl();
  return (
    <StateCard
      illustration={emptySearch}
      title={intl.formatMessage(messages.notFound)}
      headingLevel={2}
      action={
        <Button
          variant="secondary"
          size="small"
          onPress={() => {
            // The pressed button goes away with this card.
            document.getElementById("content")?.focus({ preventScroll: true });
            onClear();
          }}
        >
          <FormattedMessage {...messages.clearSearch} />
        </Button>
      }
    >
      <FormattedMessage {...notFoundMessages[view]} values={{ search }} />
    </StateCard>
  );
}
