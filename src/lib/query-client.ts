import { QueryClient } from "@tanstack/react-query";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // By default a request waits without an error while the browser is
      // offline, and a write is sent later, when the user has moved on.
      mutations: { networkMode: "always" },
      queries: {
        networkMode: "always",
        // Off by default with this network mode.
        refetchOnReconnect: true,
      },
    },
  });
}
