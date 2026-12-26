import { useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { Dialog, DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { Spinner } from "../../components/ui/spinner/spinner.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  extendPlatformTenant,
  useListPlatformInvoices,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformTenantDetail,
  PlatformTenantExtend,
} from "../../lib/api/generated/model/index.valibot.ts";
import { addDays, lastMoment } from "../../lib/wib.ts";
import { ExtendForm } from "./extend-form.tsx";
import {
  describeExtension,
  extensionLimit,
  extensionObstacle,
  runningPeriod,
} from "./extension.ts";
import {
  endMessages,
  OutdatedShopError,
  useShopChange,
} from "./use-shop-change.ts";

type ShopName = { shop: string };

const titles = defineMessages<{ trial: ShopName; grace: ShopName }>({
  trial: {
    id: "shops.extend.trial.title",
    defaultMessage: "Perpanjang masa coba {shop}?",
  },
  grace: {
    id: "shops.extend.grace.title",
    defaultMessage: "Perpanjang masa tenggang {shop}?",
  },
});
const againTitles = defineMessages<{ trial: ShopName; grace: ShopName }>({
  trial: {
    id: "shops.extend.trial.titleAgain",
    defaultMessage: "Perpanjang lagi masa coba {shop}?",
  },
  grace: {
    id: "shops.extend.grace.titleAgain",
    defaultMessage: "Perpanjang lagi masa tenggang {shop}?",
  },
});
const doneMessages = defineMessages<{
  trial: ShopName & { date: Date };
  grace: ShopName & { date: Date };
}>({
  trial: {
    id: "shops.extend.trial.done",
    defaultMessage: "Masa coba {shop} sampai {date, date, medium}",
  },
  grace: {
    id: "shops.extend.grace.done",
    defaultMessage: "Masa tenggang {shop} sampai {date, date, medium}",
  },
});
const messages = defineMessages({
  once: {
    id: "shops.extend.once",
    defaultMessage: "Hanya bisa sekali per toko. Selebihnya lewat Owner.",
  },
  extendedBefore: {
    id: "shops.extend.extendedBefore",
    defaultMessage: "Toko ini sudah pernah diperpanjang",
  },
  justExtended: {
    id: "shops.extend.justExtended",
    defaultMessage: "Toko ini baru saja diperpanjang",
  },
  moved: {
    id: "shops.extend.moved",
    defaultMessage: "Masa toko ini baru saja berubah",
  },
  movedHelp: {
    id: "shops.extend.moved.help",
    defaultMessage: "Pilih lagi tanggal berakhirnya.",
  },
  cancel: { id: "shops.extend.cancel", defaultMessage: "Batal" },
  readAgain: { id: "shops.extend.readAgain", defaultMessage: "Coba lagi" },
});
const sentenceMessage = defineMessage<{ text: string }>({
  id: "shops.extend.sentence",
  defaultMessage: "{text}.",
});

type ExtendDialogProps = {
  shop: PlatformTenantDetail;
  isOwner: boolean;
  onClose: () => void;
};

export function ExtendDialog({
  shop: current,
  isOwner,
  onClose,
}: ExtendDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  // Changes only together with a word about it, and not when the page reads the
  // shop again behind the dialog.
  const [opened] = useState(current);
  const [shop, setShop] = useState(opened);
  // Outlives the form, which starts again when the end has moved.
  const [reason, setReason] = useState("");
  const invoices = useListPlatformInvoices(
    { tenantId: shop.id, status: "open" },
    { query: { gcTime: 0 } },
  );
  const { change, isPending, error } = useShopChange({
    tenantId: shop.id,
    send: (extension: PlatformTenantExtend) =>
      extendPlatformTenant(shop.id, extension),
    isDone: ({ subscription }, { days, stateEndsAt }) =>
      subscription.status.stateEndsAt !== null &&
      Date.parse(subscription.status.stateEndsAt) ===
        addDays(new Date(stateEndsAt), days).getTime(),
    onDone: ({ name, subscription }) => {
      const { stateEndsAt } = subscription.status;
      if (period === null || stateEndsAt === null) return;
      showToast(
        intl.formatMessage(doneMessages[period.state], {
          shop: name,
          date: lastMoment(stateEndsAt),
        }),
      );
    },
    onClose,
  });
  const period = runningPeriod(shop);
  if (period === null) return null;

  async function extend(extension: PlatformTenantExtend) {
    setReason(extension.reason);
    const failure = await change(extension);
    if (!(failure instanceof OutdatedShopError)) return;
    const obstacle = extensionObstacle(failure.shop, isOwner);
    if (obstacle === null) {
      setShop(failure.shop);
      return;
    }
    showToast(intl.formatMessage(endMessages[obstacle]), "neutral");
    onClose();
  }

  const { lastExtension } = shop;
  const isExtendedMeanwhile = lastExtension?.at !== opened.lastExtension?.at;
  // A trial that has run out while the dialog was open is a grace period now.
  const isMoved = shop !== opened && !isExtendedMeanwhile;
  return (
    <Dialog
      title={intl.formatMessage(
        (lastExtension ? againTitles : titles)[period.state],
        { shop: shop.name },
      )}
      description={isOwner ? undefined : intl.formatMessage(messages.once)}
      isBusy={isPending}
      onClose={onClose}
    >
      {invoices.data ? (
        <>
          {isMoved && (
            <StatusBanner
              tone="warning"
              title={intl.formatMessage(messages.moved)}
            >
              <FormattedMessage {...messages.movedHelp} />
            </StatusBanner>
          )}
          {lastExtension && (
            <StatusBanner
              tone="warning"
              title={intl.formatMessage(
                isExtendedMeanwhile
                  ? messages.justExtended
                  : messages.extendedBefore,
              )}
            >
              <FormattedMessage
                {...sentenceMessage}
                values={{ text: describeExtension(intl, lastExtension) }}
              />
            </StatusBanner>
          )}
          <ExtendForm
            // Another end needs another date.
            key={period.endsAt}
            period={period}
            invoice={invoices.data.result[0]}
            limit={extensionLimit(shop, period, isOwner)}
            reason={reason}
            // The banners above say what has changed.
            failure={error instanceof OutdatedShopError ? null : error}
            isPending={isPending}
            onExtend={extend}
            onCancel={onClose}
          />
        </>
      ) : (
        <>
          {invoices.error ? (
            <FailureBanner error={invoices.error} />
          ) : (
            <Spinner />
          )}
          <DialogFooter>
            <Button variant="secondary" onPress={onClose}>
              <FormattedMessage {...messages.cancel} />
            </Button>
            {invoices.error && (
              <Button
                isPending={invoices.isFetching}
                onPress={() => void invoices.refetch()}
              >
                <FormattedMessage {...messages.readAgain} />
              </Button>
            )}
          </DialogFooter>
        </>
      )}
    </Dialog>
  );
}
