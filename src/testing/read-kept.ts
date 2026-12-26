import type { renderApp } from "./render-app.tsx";

/** All that the app can leave behind, as one text to search for secrets. */
export function readKept({
  router,
  queryClient,
}: Pick<ReturnType<typeof renderApp>, "router" | "queryClient">): string {
  return JSON.stringify([
    router.history.location,
    queryClient
      .getQueryCache()
      .getAll()
      .map(({ queryKey, state }) => [queryKey, state]),
    queryClient
      .getMutationCache()
      .getAll()
      .map(({ state }) => state),
    { ...localStorage },
    { ...sessionStorage },
  ]);
}
