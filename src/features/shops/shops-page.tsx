import { getRouteApi } from "@tanstack/react-router";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptyCustomers from "../../assets/empty-customers.svg";
import emptySearch from "../../assets/empty-search.svg";
import { LastPageRedirect } from "../../components/last-page-redirect.tsx";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { RowCount, Toolbar } from "../../components/layout/toolbar.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { SearchField } from "../../components/ui/search-field/search-field.tsx";
import { Select } from "../../components/ui/select/select.tsx";
import { useListPlatformTenants } from "../../lib/api/generated/endpoints.ts";
import { keepRows, PAGE_SIZE } from "../../lib/paged-list.ts";
import styles from "./shops-page.module.css";
import { ShopsSort } from "./shops-search.ts";
import { ShopsTable } from "./shops-table.tsx";

const messages = defineMessages({
  documentTitle: {
    id: "shops.list.documentTitle",
    defaultMessage: "Toko · Lumio Console",
  },
  title: { id: "shops.list.title", defaultMessage: "Toko" },
  subtitle: {
    id: "shops.list.subtitle",
    defaultMessage:
      "Cari toko, lalu lihat status langganan, outlet, dan kontak pemiliknya.",
  },
  search: {
    id: "shops.list.search",
    defaultMessage: "Cari nama toko atau nomor tagihan",
  },
  clearSearch: {
    id: "shops.list.clearSearch",
    defaultMessage: "Hapus pencarian",
  },
  sort: { id: "shops.list.sort", defaultMessage: "Urutan toko" },
  failed: {
    id: "shops.list.failed",
    defaultMessage: "Daftar toko belum bisa dibuka",
  },
  notFoundTitle: {
    id: "shops.list.notFoundTitle",
    defaultMessage: "Toko tidak ditemukan",
  },
  emptyTitle: { id: "shops.list.emptyTitle", defaultMessage: "Belum ada toko" },
  empty: {
    id: "shops.list.empty",
    defaultMessage:
      "Toko muncul di sini begitu pemiliknya mendaftar di back office Lumio.",
  },
});
const sortMessages = defineMessages({
  "-createdAt": {
    id: "shops.list.sort.newest",
    defaultMessage: "Terbaru mendaftar",
  },
  createdAt: {
    id: "shops.list.sort.oldest",
    defaultMessage: "Terlama mendaftar",
  },
  name: { id: "shops.list.sort.name", defaultMessage: "Nama A–Z" },
  "-name": { id: "shops.list.sort.nameReversed", defaultMessage: "Nama Z–A" },
});
const countMessage = defineMessage<{ total: number }>({
  id: "shops.list.count",
  defaultMessage: "{total, number} toko",
});
const notFoundMessage = defineMessage<{ search: string }>({
  id: "shops.list.notFound",
  defaultMessage:
    "Tidak ada nama toko atau nomor tagihan yang cocok dengan “{search}”.",
});

const route = getRouteApi("/_signed-in/shops/");

export function ShopsPage() {
  const intl = useIntl();
  const { search, page, sort } = route.useSearch();
  const navigate = route.useNavigate();
  const shops = useListPlatformTenants(
    { search, page, pageSize: PAGE_SIZE, sort },
    { query: { placeholderData: keepRows } },
  );
  const total = shops.data?.meta.total ?? 0;
  const count = intl.formatMessage(countMessage, { total });
  const hasNoShops = shops.data && total === 0 && search === "";

  /** A list in another order or with another search starts at its first page. */
  function changeList(change: { search: string } | { sort: ShopsSort }) {
    void navigate({
      search: (last) => ({ ...last, ...change, page: undefined }),
      replace: true,
      resetScroll: false,
    });
  }

  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(messages.subtitle)}
      />
      {!hasNoShops && (
        <Toolbar>
          <div className={styles.search}>
            <SearchField
              label={intl.formatMessage(messages.search)}
              value={search}
              onSearch={(text) => changeList({ search: text })}
            />
          </div>
          <div className={styles.sort}>
            <Select
              label={intl.formatMessage(messages.sort)}
              options={ShopsSort.options.map((value) => ({
                value,
                name: intl.formatMessage(sortMessages[value]),
              }))}
              value={sort}
              onChange={(value) => changeList({ sort: value })}
            />
          </div>
          <RowCount>{shops.data && count}</RowCount>
        </Toolbar>
      )}
      <LoadedContent
        query={shops}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<ShopsTable />}
      >
        {({ result }) => {
          if (result.length > 0) {
            return (
              <ShopsTable
                shops={result}
                isOutdated={shops.isPlaceholderData}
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
              <NoShopFound
                search={search}
                onClear={() => changeList({ search: "" })}
              />
            );
          }
          return (
            <StateCard
              illustration={emptyCustomers}
              title={intl.formatMessage(messages.emptyTitle)}
              headingLevel={2}
            >
              <FormattedMessage {...messages.empty} />
            </StateCard>
          );
        }}
      </LoadedContent>
    </Page>
  );
}

type NoShopFoundProps = { search: string; onClear: () => void };

function NoShopFound({ search, onClear }: NoShopFoundProps) {
  const intl = useIntl();
  return (
    <StateCard
      illustration={emptySearch}
      title={intl.formatMessage(messages.notFoundTitle)}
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
      <FormattedMessage {...notFoundMessage} values={{ search }} />
    </StateCard>
  );
}
