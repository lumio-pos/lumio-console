import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { I18nProvider } from "react-aria-components";
import { IntlProvider } from "react-intl";
import { WIB } from "./lib/wib.ts";

type ProvidersProps = {
  queryClient: QueryClient;
  children: ReactNode;
};

export function Providers({ queryClient, children }: ProvidersProps) {
  return (
    // The billing works in WIB, so a date reads the same on every computer.
    <IntlProvider locale="id" defaultLocale="id" timeZone={WIB}>
      <I18nProvider locale="id-ID">
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </I18nProvider>
    </IntlProvider>
  );
}
