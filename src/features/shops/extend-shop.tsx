import { useState } from "react";
import { defineMessage, defineMessages, useIntl } from "react-intl";
import { Button } from "../../components/ui/button/button.tsx";
import { UnavailableButton } from "../../components/ui/button/unavailable-button.tsx";
import type { PlatformTenantDetail } from "../../lib/api/generated/model/index.valibot.ts";
import { ExtendDialog } from "./extend-dialog.tsx";
import { extensionObstacle, runningPeriod } from "./extension.ts";
import { endMessages } from "./use-shop-change.ts";

const labels = defineMessages({
  trial: { id: "shops.extend.trial", defaultMessage: "Perpanjang masa coba" },
  grace: {
    id: "shops.extend.grace",
    defaultMessage: "Perpanjang masa tenggang",
  },
});
const usedMessage = defineMessage({
  id: "shops.extend.used",
  defaultMessage: "Sudah pernah diperpanjang. Minta Owner kalau perlu lagi.",
});

type ExtendShopProps = {
  shop: PlatformTenantDetail;
  /** Extends by more days, and again. */
  isOwner: boolean;
  canExtend: boolean;
};

/** The button on the card of the subscription, with its dialog. */
export function ExtendShop({ shop, isOwner, canExtend }: ExtendShopProps) {
  const intl = useIntl();
  const [isOpen, setIsOpen] = useState(false);
  const period = runningPeriod(shop);
  const label = period && intl.formatMessage(labels[period.state]);
  const obstacle = extensionObstacle(shop, isOwner);
  return (
    <>
      {canExtend &&
        label &&
        (obstacle === null ? (
          <Button
            variant="secondary"
            size="small"
            onPress={() => setIsOpen(true)}
          >
            {label}
          </Button>
        ) : (
          <UnavailableButton
            reason={intl.formatMessage(
              obstacle === "longest" ? endMessages.longest : usedMessage,
            )}
          >
            {label}
          </UnavailableButton>
        ))}
      {/* Stays when the shop or the role changes, to say how the extension ended. */}
      {isOpen && (
        <ExtendDialog
          shop={shop}
          isOwner={isOwner}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
