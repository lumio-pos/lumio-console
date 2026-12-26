import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useRef, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../components/failure-banner.tsx";
import { fieldProps } from "../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../components/form/focus-field.ts";
import { stateNames } from "../../components/subscription-state.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import { Dialog, DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { TextField } from "../../components/ui/text-field/text-field.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  suspendPlatformTenant,
  unsuspendPlatformTenant,
} from "../../lib/api/generated/endpoints.ts";
import type {
  PlatformTenantDetail,
  PlatformTenantSuspend,
} from "../../lib/api/generated/model/index.valibot.ts";
import { lastMoment } from "../../lib/wib.ts";
import { reasonSchema } from "./reason.ts";
import styles from "./suspension-dialog.module.css";
import { useShopChange } from "./use-shop-change.ts";

const messages = defineMessages({
  tills: { id: "shops.suspension.tills", defaultMessage: "Kasir" },
  tillsStop: {
    id: "shops.suspension.tills.stop",
    defaultMessage: "Berhenti jualan saat sinkron, maks. 7 hari",
  },
  tillsStart: {
    id: "shops.suspension.tills.start",
    defaultMessage: "Bisa jualan lagi setelah sinkron",
  },
  tillsStayStopped: {
    id: "shops.suspension.tills.stayStopped",
    defaultMessage: "Tetap tidak bisa jualan",
  },
  data: { id: "shops.suspension.data", defaultMessage: "Data" },
  dataLocked: {
    id: "shops.suspension.data.locked",
    defaultMessage: "Tidak bisa diubah. Laporan dan ekspor tetap terbuka",
  },
  invoices: { id: "shops.suspension.invoices", defaultMessage: "Tagihan" },
  invoicesRunOn: {
    id: "shops.suspension.invoices.runOn",
    defaultMessage: "Tetap berjalan seperti biasa",
  },
  status: { id: "shops.suspension.status", defaultMessage: "Status" },
  reason: { id: "shops.suspension.reason", defaultMessage: "Alasan" },
  suspendExample: {
    id: "shops.suspension.reason.suspendExample",
    defaultMessage: "Contoh: laporan penipuan dari pembeli",
  },
  unsuspendExample: {
    id: "shops.suspension.reason.unsuspendExample",
    defaultMessage: "Contoh: laporan sudah selesai",
  },
  reasonHelper: {
    id: "shops.suspension.reason.helper",
    defaultMessage: "Tercatat di riwayat aktivitas. Toko tidak melihatnya.",
  },
  cancel: { id: "shops.suspension.cancel", defaultMessage: "Batal" },
  suspend: { id: "shops.suspension.suspend", defaultMessage: "Bekukan toko" },
  unsuspend: {
    id: "shops.suspension.unsuspend",
    defaultMessage: "Aktifkan lagi",
  },
});
const periodNames = defineMessages({
  trial: { id: "shops.suspension.period.trial", defaultMessage: "Masa coba" },
  active: {
    id: "shops.suspension.period.active",
    defaultMessage: "Masa aktif",
  },
  grace: {
    id: "shops.suspension.period.grace",
    defaultMessage: "Masa tenggang",
  },
});
const shopMessages = defineMessages<{
  suspendTitle: { shop: string };
  unsuspendTitle: { shop: string };
  unsuspended: { shop: string };
}>({
  suspendTitle: {
    id: "shops.suspension.suspend.title",
    defaultMessage: "Bekukan {shop}?",
  },
  unsuspendTitle: {
    id: "shops.suspension.unsuspend.title",
    defaultMessage: "Aktifkan lagi {shop}?",
  },
  unsuspended: {
    id: "shops.suspension.unsuspended",
    defaultMessage: "{shop} tidak dibekukan lagi",
  },
});
const runsOnMessage = defineMessage<{ date: Date }>({
  id: "shops.suspension.runsOn",
  defaultMessage: "Tetap berjalan sampai {date, date, medium}",
});
const returnMessages = defineMessages<{
  trial: { date: Date };
  active: { date: Date };
  grace: { date: Date };
}>({
  trial: {
    id: "shops.suspension.returns.trial",
    defaultMessage: "Kembali Masa coba sampai {date, date, medium}",
  },
  active: {
    id: "shops.suspension.returns.active",
    defaultMessage: "Kembali Aktif sampai {date, date, medium}",
  },
  grace: {
    id: "shops.suspension.returns.grace",
    defaultMessage: "Kembali Masa tenggang sampai {date, date, medium}",
  },
});
const returnsStoppedMessage = defineMessage({
  id: "shops.suspension.returns.readOnly",
  defaultMessage: "Kembali Tidak aktif",
});

type SuspensionDialogProps = {
  shop: PlatformTenantDetail;
  onClose: () => void;
};

/** Suspends a shop, or ends its suspension. */
export function SuspensionDialog({
  shop: opened,
  onClose,
}: SuspensionDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  // The question stays the same when the page reads the shop again behind it.
  const [shop] = useState(opened);
  const { suspension } = shop;
  // v0.3.0 of the API does not send `suspension` yet.
  const isSuspended = Boolean(suspension);
  const { change, isPending, error } = useShopChange({
    tenantId: shop.id,
    send: (body: PlatformTenantSuspend) =>
      suspension
        ? unsuspendPlatformTenant(shop.id, {
            ...body,
            suspendedAt: suspension.at,
          })
        : suspendPlatformTenant(shop.id, body),
    isDone: ({ suspension: now }, { reason }) =>
      isSuspended ? !now : now?.reason === reason,
    onDone: ({ name }) => {
      // A suspension shows as a banner on the page.
      if (!isSuspended) return;
      showToast(intl.formatMessage(shopMessages.unsuspended, { shop: name }));
    },
    onClose,
  });
  const schema = v.object({ reason: reasonSchema(intl) });
  const form = useForm({
    defaultValues: { reason: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value }) => {
      await change(v.parse(schema, value));
    },
  });

  return (
    <Dialog
      size="large"
      title={intl.formatMessage(
        isSuspended ? shopMessages.unsuspendTitle : shopMessages.suspendTitle,
        { shop: shop.name },
      )}
      isBusy={isPending}
      onClose={onClose}
    >
      <form
        ref={formRef}
        // A script can submit past onSubmit. Outside a <dialog> element this
        // method sends what was typed nowhere.
        method="dialog"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <FailureBanner error={error} />
        <div className={styles.effects}>
          {isSuspended ? (
            <EffectsOfEnd shop={shop} />
          ) : (
            <EffectsOfSuspension shop={shop} />
          )}
        </div>
        <form.Field name="reason">
          {(field) => (
            <TextField
              label={intl.formatMessage(messages.reason)}
              placeholder={intl.formatMessage(
                isSuspended
                  ? messages.unsuspendExample
                  : messages.suspendExample,
              )}
              description={intl.formatMessage(messages.reasonHelper)}
              autoComplete="off"
              autoFocus
              {...fieldProps(field)}
              isReadOnly={isPending}
            />
          )}
        </form.Field>
        <DialogFooter>
          <Button variant="secondary" isDisabled={isPending} onPress={onClose}>
            <FormattedMessage {...messages.cancel} />
          </Button>
          <Button
            type="submit"
            variant={isSuspended ? "primary" : "danger"}
            isPending={isPending}
          >
            <FormattedMessage
              {...(isSuspended ? messages.unsuspend : messages.suspend)}
            />
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

type EffectsProps = Pick<SuspensionDialogProps, "shop">;

function EffectsOfSuspension({ shop }: EffectsProps) {
  const intl = useIntl();
  const { state, stateEndsAt } = shop.subscription.status;
  return (
    <DetailList>
      <Detail name={intl.formatMessage(messages.tills)}>
        <FormattedMessage
          {...(state === "read_only"
            ? messages.tillsStayStopped
            : messages.tillsStop)}
        />
      </Detail>
      <Detail name={intl.formatMessage(messages.data)}>
        <FormattedMessage {...messages.dataLocked} />
      </Detail>
      <Detail name={intl.formatMessage(messages.invoices)}>
        <FormattedMessage {...messages.invoicesRunOn} />
      </Detail>
      {/* A newer API can have more states. */}
      {state !== "read_only" &&
        state in periodNames &&
        stateEndsAt !== null && (
          <Detail name={intl.formatMessage(periodNames[state])}>
            <FormattedMessage
              {...runsOnMessage}
              values={{ date: lastMoment(stateEndsAt) }}
            />
          </Detail>
        )}
    </DetailList>
  );
}

function EffectsOfEnd({ shop }: EffectsProps) {
  const intl = useIntl();
  const { state, stateEndsAt } = shop.subscription.status;
  const isStopped = state === "read_only" || stateEndsAt === null;
  return (
    <DetailList>
      <Detail name={intl.formatMessage(messages.status)}>
        {isStopped ? (
          <FormattedMessage {...returnsStoppedMessage} />
        ) : state in returnMessages ? (
          <FormattedMessage
            {...returnMessages[state]}
            values={{ date: lastMoment(stateEndsAt) }}
          />
        ) : (
          <FormattedMessage {...stateNames.unknown} />
        )}
      </Detail>
      <Detail name={intl.formatMessage(messages.tills)}>
        <FormattedMessage
          {...(isStopped ? messages.tillsStayStopped : messages.tillsStart)}
        />
      </Detail>
      <Detail name={intl.formatMessage(messages.invoices)}>
        <FormattedMessage {...messages.invoicesRunOn} />
      </Detail>
    </DetailList>
  );
}
