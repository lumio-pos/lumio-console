import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useRef } from "react";
import { defineMessages, type MessageDescriptor, useIntl } from "react-intl";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  getGetPlatformTenantQueryKey,
  getGetPlatformTenantQueryOptions,
  getListPlatformInvoicesQueryKey,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformTenantDetail,
  PlatformTenantDetailBody,
} from "../../lib/api/generated/model/index.valibot.ts";
import {
  ApiError,
  type ErrorCode,
  isError,
  isUnclear,
} from "../../lib/api/request.ts";

/** Also for an extension, which finds out for itself what is in its way. */
export const endMessages = defineMessages({
  gone: { id: "shops.change.gone", defaultMessage: "Toko ini sudah tidak ada" },
  notRunning: {
    id: "shops.change.notRunning",
    defaultMessage:
      "Tidak jadi diperpanjang. Toko ini baru saja bayar, atau masanya sudah habis.",
  },
  extended: {
    id: "shops.change.extended",
    defaultMessage: "Toko ini sudah pernah diperpanjang",
  },
  longest: {
    id: "shops.change.longest",
    defaultMessage:
      "Sudah paling lama. Lewat dari ini tagihannya tidak bisa dibayar.",
  },
  suspended: {
    id: "shops.change.suspended",
    defaultMessage: "Toko ini sudah dibekukan",
  },
  // Also when a newer suspension runs, which the page then shows.
  suspensionEnded: {
    id: "shops.change.suspensionEnded",
    defaultMessage: "Pembekuan ini sudah diakhiri",
  },
});

/** The refusals after which another try has no sense. */
const ends: Partial<Record<ErrorCode, MessageDescriptor>> = {
  "E-700011": endMessages.gone,
  "E-700019": endMessages.notRunning,
  "E-700021": endMessages.extended,
  "E-700023": endMessages.suspended,
  "E-700024": endMessages.suspensionEnded,
};

/** The change was made for a period that has moved. It brings the shop as it is. */
export class OutdatedShopError extends Error {
  readonly shop: PlatformTenantDetail;

  constructor(shop: PlatformTenantDetail) {
    super("The shop has changed");
    this.shop = shop;
  }
}

type ShopChange<Variables> = {
  tenantId: string;
  send: (variables: Variables) => Promise<PlatformTenantDetailBody>;
  /** Whether the shop has the change, for when the answer to it got lost. */
  isDone: (shop: PlatformTenantDetail, variables: Variables) => boolean;
  onDone: (shop: PlatformTenantDetail) => void;
  /** Also when there is nothing left to change. */
  onClose: () => void;
};

/** An extension, a suspension or its end. The page shows the answer at once. */
export function useShopChange<Variables>({
  tenantId,
  send,
  isDone,
  onDone,
  onClose,
}: ShopChange<Variables>) {
  const intl = useIntl();
  const showToast = useToast();
  const queryClient = useQueryClient();
  // Beside the state, which a second press in the same moment does not see yet.
  const isSent = useRef(false);
  // The API may have done a try whose answer got lost. It then refuses the next
  // one, which can say something else, as if somebody else had been first.
  const lostTries = useRef<Variables[]>([]);

  const { mutateAsync, isPending, error } = useMutation({
    mutationFn: async (variables: Variables) => {
      try {
        return await send(variables);
      } catch (thrown) {
        const isOutdated = isError(thrown, "E-700020");
        if (isUnclear(thrown)) lostTries.current.push(variables);
        if (!isOutdated && lostTries.current.length === 0) throw thrown;
        const now = await readAgain();
        if (now && lostTries.current.some((lost) => isDone(now.result, lost))) {
          return now;
        }
        if (now && isOutdated) throw new OutdatedShopError(now.result);
        throw thrown;
      }
    },
  });

  /** Undefined when it cannot be read either. */
  async function readAgain(): Promise<PlatformTenantDetailBody | undefined> {
    // Otherwise it would join a read that began before the change.
    await queryClient.cancelQueries({
      queryKey: getGetPlatformTenantQueryKey(tenantId),
    });
    try {
      return await queryClient.fetchQuery({
        ...getGetPlatformTenantQueryOptions(tenantId),
        retry: false,
      });
    } catch {
      return undefined;
    }
  }

  /** Gives back the failure that the person has to see. */
  async function change(variables: Variables): Promise<Error | null> {
    if (isSent.current) return null;
    isSent.current = true;
    try {
      const body = await mutateAsync(variables);
      // Before the dialog closes, because the focus goes back to a button that
      // the change can replace.
      // A read that began before the change would bring the old shop back.
      await queryClient.cancelQueries({
        queryKey: getGetPlatformTenantQueryKey(tenantId),
      });
      queryClient.setQueryData(getGetPlatformTenantQueryKey(tenantId), body);
      onDone(body.result);
      onClose();
      return null;
    } catch (thrown) {
      const failure = thrown as Error;
      const end = describeEnd(failure);
      if (end === undefined) return failure;
      showToast(intl.formatMessage(end), "neutral");
      void queryClient.invalidateQueries({
        queryKey: getGetPlatformTenantQueryKey(tenantId),
      });
      onClose();
      return null;
    } finally {
      isSent.current = false;
      // An extended trial moves the open invoice.
      void queryClient.invalidateQueries({
        queryKey: getListPlatformInvoicesQueryKey(),
      });
    }
  }

  // On another page nobody would see how the change ended. The end of the
  // session still leads to the sign-in.
  useBlocker({
    disabled: !isPending,
    shouldBlockFn: ({ next }) => next.pathname !== "/sign-in",
  });

  return { change, isPending, error };
}

function describeEnd(failure: Error): MessageDescriptor | undefined {
  if (!(failure instanceof ApiError)) return undefined;
  return failure.errors
    .map(({ code }) => ends[code])
    .find((message) => message !== undefined);
}
