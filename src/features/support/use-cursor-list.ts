import { type QueryKey, useInfiniteQuery } from "@tanstack/react-query";
import type { LoadMoreProps } from "../../components/ui/table/load-more.tsx";
import type { ApiError } from "../../lib/api/request.ts";
import { readOnce } from "./read-under-access.ts";

type Page<Row> = {
  result: Row[];
  meta: { hasMore?: boolean; nextCursor?: string };
};

/**
 * A list that grows by its cursor. Under support access it is an entry in the
 * log of the shop.
 */
export function useCursorList<Row>(
  queryKey: QueryKey,
  readPage: (
    cursor: string | undefined,
    signal: AbortSignal,
  ) => Promise<Page<Row>>,
) {
  const query = useInfiniteQuery<Page<Row>, ApiError, Row[], QueryKey, string>({
    queryKey: [...queryKey, "rows"],
    queryFn: ({ pageParam, signal }) =>
      readPage(pageParam || undefined, signal),
    initialPageParam: "",
    getNextPageParam: (last) => last.meta.nextCursor,
    select: ({ pages }) => pages.flatMap(({ result }) => result),
    ...readOnce,
  });
  const nextPageError = query.isFetchNextPageError ? query.error : null;
  const loadMore: LoadMoreProps | undefined = query.hasNextPage
    ? {
        isPending: query.isFetchingNextPage,
        error: nextPageError,
        onPress: () => void query.fetchNextPage(),
      }
    : undefined;
  return {
    /** For LoadedContent. */
    query: {
      ...query,
      // Said beside the button that asked for more.
      error: nextPageError ? null : query.error,
    },
    loadMore,
  };
}
