import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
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
import { Button } from "../../components/ui/button/button.tsx";
import {
  Detail,
  DetailList,
} from "../../components/ui/detail-list/detail-list.tsx";
import { Dialog, DialogFooter } from "../../components/ui/dialog/dialog.tsx";
import { TextField } from "../../components/ui/text-field/text-field.tsx";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  getGetPlatformSupportAccessQueryKey,
  useCreatePlatformSupportAccess,
} from "../../lib/api/generated/endpoints.ts";
import { isError, isUnclear } from "../../lib/api/request.ts";
import { cleanText } from "../../lib/clean-text.ts";
import styles from "./ask-access-dialog.module.css";

const MAX_LENGTH = 200;

const messages = defineMessages({
  description: {
    id: "support.ask.description",
    defaultMessage:
      "Pemilik toko yang mengizinkan. Berlaku 24 jam setelah itu.",
  },
  reason: {
    id: "support.ask.reason",
    defaultMessage: "Alasan untuk pemilik toko",
  },
  reasonHelp: {
    id: "support.ask.reason.help",
    defaultMessage: "Pemilik toko membaca ini sebelum mengizinkan.",
  },
  reasonEmpty: {
    id: "support.ask.reason.empty",
    defaultMessage: "Tulis alasannya.",
  },
  reasonLong: {
    id: "support.ask.reason.long",
    defaultMessage: "Tulis alasan paling panjang 200 karakter.",
  },
  visible: { id: "support.ask.visible", defaultMessage: "Bisa dilihat" },
  visibleText: {
    id: "support.ask.visible.text",
    defaultMessage: "Penjualan dan operasi yang gagal",
  },
  never: { id: "support.ask.never", defaultMessage: "Tidak pernah" },
  neverText: {
    id: "support.ask.never.text",
    defaultMessage: "PIN, kata sandi, dan token",
  },
  logged: { id: "support.ask.logged", defaultMessage: "Dicatat" },
  loggedText: {
    id: "support.ask.logged.text",
    defaultMessage: "Setiap halaman yang kamu buka",
  },
  cancel: { id: "support.ask.cancel", defaultMessage: "Batal" },
  submit: { id: "support.ask.submit", defaultMessage: "Kirim permintaan" },
  done: {
    id: "support.ask.done",
    defaultMessage: "Permintaan akses sudah dikirim",
  },
  askedBefore: {
    id: "support.ask.askedBefore",
    defaultMessage: "Permintaanmu yang sebelumnya sudah sampai di toko.",
  },
});
const titleMessage = defineMessage<{ shop: string }>({
  id: "support.ask.title",
  defaultMessage: "Minta akses ke penjualan {shop}?",
});

type AskAccessDialogProps = {
  tenantId: string;
  shopName: string;
  onClose: () => void;
};

export function AskAccessDialog({
  tenantId,
  shopName,
  onClose,
}: AskAccessDialogProps) {
  const intl = useIntl();
  const showToast = useToast();
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);
  // The same for every try, so that a try after a lost answer makes no second
  // request.
  const [id] = useState(() => crypto.randomUUID());
  const queryKey = getGetPlatformSupportAccessQueryKey(tenantId);
  const { mutate, isPending, error } = useCreatePlatformSupportAccess({
    mutation: {
      onSuccess: async (body) => {
        // A read that began before the request would take it away again.
        await queryClient.cancelQueries({ queryKey, exact: true });
        queryClient.setQueryData(queryKey, body);
        showToast(intl.formatMessage(messages.done));
        onClose();
      },
      onError: (failure) => {
        // From another tab, or a try whose answer was lost.
        const isAskedBefore =
          isError(failure, "E-700031") || isError(failure, "E-100009");
        if (!isAskedBefore && !isUnclear(failure)) return;
        void queryClient.invalidateQueries({ queryKey, exact: true });
        // The shop may have it. The form stays for another try.
        if (!isAskedBefore) return;
        showToast(intl.formatMessage(messages.askedBefore), "neutral");
        onClose();
      },
    },
  });
  const schema = v.object({
    reason: v.pipe(
      v.string(),
      v.transform(cleanText),
      v.nonEmpty(intl.formatMessage(messages.reasonEmpty)),
      v.maxCodePoints(MAX_LENGTH, intl.formatMessage(messages.reasonLong)),
    ),
  });
  const form = useForm({
    defaultValues: { reason: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) =>
      mutate({ tenantId, data: { id, ...v.parse(schema, value) } }),
  });

  return (
    <Dialog
      title={intl.formatMessage(titleMessage, { shop: shopName })}
      description={intl.formatMessage(messages.description)}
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
          if (!isPending) void form.handleSubmit();
        }}
      >
        <FailureBanner error={error} />
        <form.Field name="reason">
          {(field) => (
            <TextField
              label={intl.formatMessage(messages.reason)}
              description={intl.formatMessage(messages.reasonHelp)}
              autoComplete="off"
              autoFocus
              {...fieldProps(field)}
              isReadOnly={isPending}
            />
          )}
        </form.Field>
        <div className={styles.rules}>
          <DetailList>
            <Detail name={intl.formatMessage(messages.visible)}>
              <FormattedMessage {...messages.visibleText} />
            </Detail>
            <Detail name={intl.formatMessage(messages.never)}>
              <FormattedMessage {...messages.neverText} />
            </Detail>
            <Detail name={intl.formatMessage(messages.logged)}>
              <FormattedMessage {...messages.loggedText} />
            </Detail>
          </DetailList>
        </div>
        <DialogFooter>
          <Button variant="secondary" isDisabled={isPending} onPress={onClose}>
            <FormattedMessage {...messages.cancel} />
          </Button>
          <Button type="submit" isPending={isPending}>
            <FormattedMessage {...messages.submit} />
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
