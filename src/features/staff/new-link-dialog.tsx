import { defineMessage, defineMessages, useIntl } from "react-intl";
import { ConfirmDialog } from "../../components/ui/dialog/confirm-dialog.tsx";
import { StatusBanner } from "../../components/ui/status-banner/status-banner.tsx";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import { firstName } from "./person.ts";
import { StaffFailure } from "./staff-failure.tsx";
import type { LinkNews } from "./use-new-link.ts";

const ownMessages = defineMessages({
  title: {
    id: "staff.newLink.own.title",
    defaultMessage: "Kirim link baru ke emailmu?",
  },
  loss: {
    id: "staff.newLink.own.loss",
    defaultMessage:
      "Aksesmu berhenti sekarang juga sampai akunmu diaktifkan lagi lewat link itu.",
  },
  hasAccess: {
    id: "staff.newLink.own.hasAccess",
    defaultMessage: "Kamu masih punya akses. Mungkin link tadi tidak terkirim.",
  },
  unknown: {
    id: "staff.newLink.own.unknown",
    defaultMessage:
      "Belum tahu apakah link ini terkirim. Kalau terkirim, kamu tidak bisa masuk sampai akunmu diaktifkan lewat link itu.",
  },
});
const messages = defineMessages<{
  title: { name: string };
  loss: { name: string; email: string };
  lossOfLink: { email: string };
  unknown: { name: string };
  justActivated: { name: string };
  hasAccess: { name: string };
}>({
  title: {
    id: "staff.newLink.title",
    defaultMessage: "Kirim link baru ke {name}?",
  },
  loss: {
    id: "staff.newLink.loss",
    defaultMessage:
      "Akses {name} berhenti sekarang juga sampai akunnya diaktifkan lagi lewat link yang dikirim ke {email}. Pastikan dulu, misalnya lewat telepon, bahwa {name} yang memintanya.",
  },
  lossOfLink: {
    id: "staff.newLink.lossOfLink",
    defaultMessage:
      "Link baru dikirim ke {email}. Link sebelumnya, kalau ada, tidak berlaku lagi.",
  },
  unknown: {
    id: "staff.newLink.unknown",
    defaultMessage:
      "Belum tahu apakah link ini terkirim. Kalau terkirim, {name} tidak bisa masuk sampai akunnya diaktifkan lewat link itu.",
  },
  justActivated: {
    id: "staff.newLink.hasJustActivated",
    defaultMessage: "{name} baru saja mengaktifkan akunnya.",
  },
  hasAccess: {
    id: "staff.newLink.hasAccess",
    defaultMessage:
      "{name} punya akses sekarang. Mungkin link tadi tidak terkirim, atau akunnya sudah diaktifkan lewat link itu.",
  },
});
const confirmMessage = defineMessage({
  id: "staff.newLink.confirm",
  defaultMessage: "Kirim link",
});

type NewLinkDialogProps = {
  person: PlatformStaff;
  /** The person is the one who looks at the page. */
  isOwn: boolean;
  /** What the person who confirms does not know yet. */
  news?: LinkNews;
  isPending: boolean;
  error: Error | null;
  /** The link may have gone out, although no clear answer came. */
  isUnknown: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function NewLinkDialog({
  person,
  isOwn,
  news,
  isPending,
  error,
  isUnknown,
  onConfirm,
  onClose,
}: NewLinkDialogProps) {
  const intl = useIntl();
  const { email } = person;
  const name = firstName(person);

  function describeLoss(): string {
    if (!person.hasAccess)
      return intl.formatMessage(messages.lossOfLink, { email });
    return isOwn
      ? intl.formatMessage(ownMessages.loss)
      : intl.formatMessage(messages.loss, { name, email });
  }

  return (
    <ConfirmDialog
      title={
        isOwn
          ? intl.formatMessage(ownMessages.title)
          : intl.formatMessage(messages.title, { name: person.name })
      }
      confirmLabel={intl.formatMessage(confirmMessage)}
      tone="primary"
      isPending={isPending}
      failure={
        <>
          {news && !isUnknown && (
            <StatusBanner tone="warning">
              {isOwn
                ? intl.formatMessage(ownMessages.hasAccess)
                : intl.formatMessage(messages[news], { name })}
            </StatusBanner>
          )}
          {isUnknown ? (
            <StatusBanner tone="warning">
              {isOwn
                ? intl.formatMessage(ownMessages.unknown)
                : intl.formatMessage(messages.unknown, { name })}
            </StatusBanner>
          ) : (
            <StaffFailure error={error} action="sendLink" />
          )}
        </>
      }
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {describeLoss()}
    </ConfirmDialog>
  );
}
