import {
  type InfiniteData,
  type QueryKey,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import emptyCustomers from "../../assets/empty-customers.svg";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { focusContent, Page } from "../../components/layout/page.tsx";
import { StateCard } from "../../components/layout/state-card.tsx";
import { LoadedContent } from "../../components/loaded-content.tsx";
import { NothingFound } from "../../components/nothing-found.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import {
  getListPlatformAuditEntriesQueryKey,
  listPlatformAuditEntries,
  useGetPlatformTenant,
  useListPlatformAuditActors,
  useListPlatformTenants,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformAuditEntryListBody } from "../../lib/api/generated/model/index.valibot.ts";
import type { ApiError } from "../../lib/api/request.ts";
import { PAGE_SIZE } from "../../lib/paged-list.ts";
import { todayInWib } from "../../lib/wib.ts";
import { actionNames } from "./action-names.ts";
import { formatDays, spanOf } from "./log-dates.ts";
import { LogFilters } from "./log-filters.tsx";
import { isLogPeriod, LogAction, type LogSearch } from "./log-search.ts";
import styles from "./log-page.module.css";
import { LogTable } from "./log-table.tsx";

/** The most that the API gives at once. The lists of the filters end there. */
const FILTER_SIZE = 200;

const messages = defineMessages({
  documentTitle: {
    id: "log.documentTitle",
    defaultMessage: "Riwayat aktivitas · Lumio Console",
  },
  title: { id: "log.title", defaultMessage: "Riwayat aktivitas" },
  subtitle: {
    id: "log.subtitle",
    defaultMessage:
      "Semua yang dilakukan staf di console. Disimpan 3 tahun dan tidak bisa diubah.",
  },
  // The API leaves them out for every other role, and its answer does not say so.
  subtitleWithoutFailedSignIns: {
    id: "log.subtitleWithoutFailedSignIns",
    defaultMessage:
      "Kegiatan staf di console. Gagal masuk hanya terlihat oleh Owner. Disimpan 3 tahun dan tidak bisa diubah.",
  },
  failed: {
    id: "log.failed",
    defaultMessage: "Riwayat aktivitas belum bisa dibuka",
  },
  otherActor: { id: "log.otherActor", defaultMessage: "Staf terpilih" },
  otherShop: { id: "log.otherShop", defaultMessage: "Toko terpilih" },
  emptyTitle: { id: "log.emptyTitle", defaultMessage: "Belum ada kegiatan" },
  empty: {
    id: "log.empty",
    defaultMessage: "Kegiatan staf di console muncul di sini.",
  },
  notFoundTitle: {
    id: "log.notFoundTitle",
    defaultMessage: "Belum ada kegiatan yang cocok",
  },
  clear: { id: "log.clear", defaultMessage: "Hapus filter" },
  retryLists: { id: "log.retryLists", defaultMessage: "Coba lagi" },
});
const notFoundMessage = defineMessage<{
  hasActor: string;
  actor: string;
  hasShop: string;
  shop: string;
  hasAction: string;
  action: string;
  date: string;
  days: string;
}>({
  id: "log.notFound",
  defaultMessage:
    "Tidak ada kegiatan{hasActor, select, yes { {actor}} other {}}{hasShop, select, yes { untuk {shop}} other {}}{hasAction, select, yes { dengan jenis “{action}”} other {}}{date, select, none {} today { hari ini} week { dalam 7 hari terakhir} month { dalam 30 hari terakhir} other { pada {days}}}.",
});

const route = getRouteApi("/_signed-in/log");

export function LogPage({ isOwner }: { isOwner: boolean }) {
  const intl = useIntl();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { actorStaffId, tenantId, date } = search;
  // Moves only with a choice of a filter. After midnight the rows after a
  // cursor would otherwise belong to other days than the rows before it.
  const [today, setToday] = useState(todayInWib);
  // An address can ask for what this role cannot choose.
  const actions = LogAction.options.filter(
    (value) => isOwner || value !== "staff.sign_in_failed",
  );
  const action = actions.find((value) => value === search.action);
  const exact = { actorStaffId, tenantId, action };
  const filters = { ...exact, date };
  const asked = { ...exact, ...(date && spanOf(date, today)) };
  const isFiltered = Object.values(filters).some(Boolean);

  const entries = useInfiniteQuery<
    PlatformAuditEntryListBody,
    ApiError,
    InfiniteData<PlatformAuditEntryListBody, string>,
    QueryKey,
    string
  >({
    queryKey: [...getListPlatformAuditEntriesQueryKey(asked), "rows"],
    queryFn: ({ pageParam, signal }) =>
      listPlatformAuditEntries(
        { ...asked, cursor: pageParam || undefined, limit: PAGE_SIZE },
        { signal },
      ),
    // A cursor marks the last row that is shown, so an entry that arrives in
    // the meantime moves none of the rows after it.
    initialPageParam: "",
    getNextPageParam: (last) => last.meta.nextCursor,
    placeholderData: keepEntries,
    // Nothing is kept for the next visit: rows from before a payment, or an
    // empty answer from then, would pass for the log of now.
    gcTime: 0,
  });
  // When the focus of the window reads the log again, the query keeps the error
  // but forgets that it came from the next page.
  const [lastNextPageError, setLastNextPageError] = useState<ApiError | null>(
    null,
  );
  const nextPageError =
    entries.isFetchNextPageError || entries.error === lastNextPageError
      ? entries.error
      : null;
  const actors = useListPlatformAuditActors({ pageSize: FILTER_SIZE });
  const shopList = useListPlatformTenants({
    pageSize: FILTER_SIZE,
    sort: "name",
  });
  const listed = shopList.data?.result ?? [];
  const listedShop = listed.find(({ id }) => id === tenantId);
  const unlisted = useGetPlatformTenant(tenantId ?? "", {
    query: {
      enabled: tenantId !== undefined && !listedShop && !shopList.isPending,
    },
  });
  // Both have a name before their lists answer, so that the empty page names
  // every filter that was asked with.
  const actorName =
    actorStaffId &&
    (actors.data?.result.find(({ staffId }) => staffId === actorStaffId)
      ?.name ??
      intl.formatMessage(messages.otherActor));
  const shopName =
    tenantId &&
    (listedShop?.name ??
      unlisted.data?.result.name ??
      intl.formatMessage(messages.otherShop));

  function changeFilters(change: LogSearch) {
    setToday(todayInWib());
    void navigate({
      search: (last) => ({ ...last, ...change }),
      replace: true,
      resetScroll: false,
    });
  }

  function clearFilters() {
    // The pressed button goes away with the filters.
    focusContent();
    changeFilters({
      actorStaffId: undefined,
      tenantId: undefined,
      action: undefined,
      date: undefined,
    });
  }

  async function loadMore() {
    const { isFetchNextPageError, error } = await entries.fetchNextPage();
    if (isFetchNextPageError) setLastNextPageError(error);
  }

  const listsError = actors.error ?? shopList.error;

  function retryLists() {
    // The pressed button goes away with the failure.
    focusContent();
    for (const list of [actors, shopList]) {
      if (list.isError) void list.refetch();
    }
  }

  function renderNotFound() {
    return (
      <NothingFound
        title={intl.formatMessage(messages.notFoundTitle)}
        actionLabel={intl.formatMessage(messages.clear)}
        onReset={clearFilters}
      >
        <FormattedMessage
          {...notFoundMessage}
          values={{
            hasActor: actorName ? "yes" : "no",
            actor: actorName ?? "",
            hasShop: shopName ? "yes" : "no",
            shop: shopName ?? "",
            hasAction: action ? "yes" : "no",
            action: action ? intl.formatMessage(actionNames[action]) : "",
            date: date ?? "none",
            days: date && !isLogPeriod(date) ? formatDays(intl, date) : "",
          }}
        />
      </NothingFound>
    );
  }

  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(
          isOwner ? messages.subtitle : messages.subtitleWithoutFailedSignIns,
        )}
      />
      <LogFilters
        search={filters}
        actors={actors.data?.result ?? []}
        shops={listed}
        actions={actions}
        actorName={actorName}
        shopName={shopName}
        onChange={changeFilters}
        onClear={isFiltered ? clearFilters : undefined}
      />
      {listsError && (
        <div className={styles.failure}>
          <FailureBanner error={listsError} />
          <Button variant="secondary" size="small" onPress={retryLists}>
            <FormattedMessage {...messages.retryLists} />
          </Button>
        </div>
      )}
      <LoadedContent
        query={{
          ...entries,
          // Said beside the button that asked for more.
          error: nextPageError ? null : entries.error,
        }}
        failureTitle={intl.formatMessage(messages.failed)}
        pending={<LogTable />}
      >
        {({ pages }) => {
          const rows = pages.flatMap(({ result }) => result);
          if (rows.length > 0) {
            return (
              <LogTable
                entries={rows}
                isOutdated={entries.isPlaceholderData}
                loadMore={
                  // Rows below a first page that could not be read again
                  // would hide that the newest entries are missing.
                  entries.hasNextPage &&
                  !entries.isPlaceholderData &&
                  (!entries.isRefetchError || nextPageError)
                    ? {
                        // A press would cancel the read of the newest entries.
                        isPending: entries.isFetching,
                        error: nextPageError,
                        onPress: () => void loadMore(),
                      }
                    : undefined
                }
              />
            );
          }
          if (isFiltered) return renderNotFound();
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

/** As `keepRows`, for a list that grows. */
function keepEntries(
  last: InfiniteData<PlatformAuditEntryListBody, string> | undefined,
) {
  return last?.pages[0]?.result.length ? last : undefined;
}
