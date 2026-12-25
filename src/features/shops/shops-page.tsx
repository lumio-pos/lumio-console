import { getRouteApi } from "@tanstack/react-router";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptyCustomers from "../../assets/empty-customers.svg";
import { LastPageRedirect } from "../../components/last-page-redirect.tsx";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { focusContent, Page } from "../../components/layout/page.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { RowCount, Toolbar } from "../../components/layout/toolbar.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { NothingFound } from "../../components/nothing-found.tsx";
import { stateNames } from "../../components/subscription-state.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { SearchField } from "../../components/ui/search-field/search-field.tsx";
import { Select } from "../../components/ui/select/select.tsx";
import { useListPlatformTenants } from "../../lib/api/generated/endpoints.ts";
import { PlatformTenantState } from "../../lib/api/generated/model/index.valibot.ts";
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
  state: { id: "shops.list.state", defaultMessage: "Status toko" },
  anyState: { id: "shops.list.state.any", defaultMessage: "Semua status" },
  clearFilter: { id: "shops.list.clearFilter", defaultMessage: "Hapus filter" },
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

const noneInStateMessage = defineMessage<{ state: string }>({
  id: "shops.list.noneInState",
  defaultMessage: "Tidak ada toko dengan status {state}.",
});
const notFoundInStateMessage = defineMessage<{ search: string; state: string }>(
  {
    id: "shops.list.notFoundInState",
    defaultMessage:
      "Tidak ada toko dengan status {state} yang cocok dengan “{search}”.",
  },
);

/** The value of the choice that filters nothing. */
const ANY = "all";

const route = getRouteApi("/_signed-in/shops/");

export function ShopsPage() {
  const intl = useIntl();
  const { search, page, state, sort } = route.useSearch();
  const navigate = route.useNavigate();
  const shops = useListPlatformTenants(
    { search, page, pageSize: PAGE_SIZE, state, sort },
    { query: { placeholderData: keepRows } },
  );
  const total = shops.data?.meta.total ?? 0;
  const count = intl.formatMessage(countMessage, { total });
  const hasNoShops = shops.data && total === 0 && search === "" && !state;

  /** Another list starts at its first page. */
  function changeList(change: {
    search?: string;
    state?: PlatformTenantState;
    sort?: ShopsSort;
  }) {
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
          <div className={styles.state}>
            <Select
              label={intl.formatMessage(messages.state)}
              options={[
                { value: ANY, name: intl.formatMessage(messages.anyState) },
                ...PlatformTenantState.options.map((value) => ({
                  value,
                  name: intl.formatMessage(stateNames[value]),
                })),
              ]}
              value={state ?? ANY}
              onChange={(value) =>
                changeList({ state: value === ANY ? undefined : value })
              }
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
          {state && (
            <Button
              variant="ghost"
              size="small"
              onPress={() => {
                // The button goes away with the filter.
                focusContent();
                changeList({ state: undefined });
              }}
            >
              <FormattedMessage {...messages.clearFilter} />
            </Button>
          )}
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
          if (state) {
            const name = intl.formatMessage(stateNames[state]);
            return (
              <NothingFound
                title={intl.formatMessage(messages.notFoundTitle)}
                actionLabel={intl.formatMessage(messages.clearFilter)}
                onReset={() => changeList({ state: undefined })}
              >
                {search === "" ? (
                  <FormattedMessage
                    {...noneInStateMessage}
                    values={{ state: name }}
                  />
                ) : (
                  <FormattedMessage
                    {...notFoundInStateMessage}
                    values={{ search, state: name }}
                  />
                )}
              </NothingFound>
            );
          }
          if (search !== "") {
            return (
              <NothingFound
                title={intl.formatMessage(messages.notFoundTitle)}
                actionLabel={intl.formatMessage(messages.clearSearch)}
                onReset={() => changeList({ search: "" })}
              >
                <FormattedMessage {...notFoundMessage} values={{ search }} />
              </NothingFound>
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
