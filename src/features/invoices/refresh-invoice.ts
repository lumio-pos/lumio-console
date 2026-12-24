import type { QueryClient } from "@tanstack/react-query";
import {
  getGetPlatformTenantQueryKey,
  getListPlatformInvoicesQueryKey,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformInvoice,
  PlatformInvoiceListBody,
} from "../../lib/api/generated/model/index.valibot.ts";

/** Reads the open lists and the page of the shop of this invoice again. */
export function readAgain(
  queryClient: QueryClient,
  { tenant }: PlatformInvoice,
): void {
  void queryClient.invalidateQueries({
    queryKey: getListPlatformInvoicesQueryKey(),
  });
  // A payment moves the dates of the subscription.
  void queryClient.invalidateQueries({
    queryKey: getGetPlatformTenantQueryKey(tenant.id),
  });
}

// The two below change the lists before they are read again, because the button
// of the invoice has to be gone when the dialog gives the focus back.

/** Only for a paid invoice. An open one can be older than the one in a list. */
export function showPaidInvoice(
  queryClient: QueryClient,
  invoice: PlatformInvoice,
): void {
  changeLists(queryClient, (body) => ({
    ...body,
    result: body.result.map((row) => (row.id === invoice.id ? invoice : row)),
  }));
  readAgain(queryClient, invoice);
}

export function removeInvoice(
  queryClient: QueryClient,
  invoice: PlatformInvoice,
): void {
  changeLists(queryClient, (body) => {
    const result = body.result.filter(({ id }) => id !== invoice.id);
    const removed = body.result.length - result.length;
    const { total = 0 } = body.meta;
    return { ...body, result, meta: { ...body.meta, total: total - removed } };
  });
  readAgain(queryClient, invoice);
}

function changeLists(
  queryClient: QueryClient,
  change: (body: PlatformInvoiceListBody) => PlatformInvoiceListBody,
): void {
  queryClient.setQueriesData<PlatformInvoiceListBody>(
    { queryKey: getListPlatformInvoicesQueryKey() },
    (body) => body && change(body),
  );
}
