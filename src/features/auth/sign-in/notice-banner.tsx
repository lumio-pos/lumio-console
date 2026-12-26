import type { ComponentProps } from "react";
import {
  defineMessage,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import type { SignInNotice } from "../sign-in-notice.ts";

type Notice = {
  tone: ComponentProps<typeof StatusBanner>["tone"];
  title?: MessageDescriptor;
  text: MessageDescriptor;
};

/** Why a sign-in that had begun is back on its first page. */
export type Setback =
  | "expired"
  | "no-authenticator"
  | "google-incomplete"
  | "google-refused"
  | "google-unavailable"
  | "google-off";
export type FirstPageNotice = SignInNotice["kind"] | Setback;

const notices: Record<FirstPageNotice, Notice> = {
  "session-ended": {
    tone: "neutral",
    text: defineMessage({
      id: "auth.signIn.notice.sessionEnded",
      defaultMessage: "Sesimu berakhir. Masuk lagi untuk lanjut.",
    }),
  },
  "account-ready": {
    tone: "success",
    text: defineMessage({
      id: "auth.signIn.notice.accountReady",
      // The code of the set-up counts as used, so the API refuses it here.
      defaultMessage:
        "Akunmu aktif. Masuk dengan kode email, lalu pakai kode berikutnya di aplikasi autentikator.",
    }),
  },
  expired: {
    tone: "neutral",
    text: defineMessage({
      id: "auth.signIn.notice.expired",
      defaultMessage:
        "Waktu untuk masuk habis. Minta kode baru untuk mulai lagi.",
    }),
  },
  "no-authenticator": {
    tone: "warning",
    text: defineMessage({
      id: "auth.signIn.notice.noAuthenticator",
      defaultMessage:
        "Akunmu belum punya autentikator, jadi belum bisa masuk di sini. Minta Owner kirim link baru.",
    }),
  },
  "google-incomplete": {
    tone: "error",
    title: defineMessage({
      id: "auth.signIn.notice.googleIncompleteTitle",
      defaultMessage: "Masuk dengan Google belum selesai",
    }),
    text: defineMessage({
      id: "auth.signIn.notice.googleIncomplete",
      defaultMessage: "Coba lagi, atau masuk dengan kode email.",
    }),
  },
  "google-refused": {
    tone: "error",
    title: defineMessage({
      id: "auth.signIn.notice.googleRefusedTitle",
      defaultMessage: "Akun Google ini tidak bisa dipakai",
    }),
    text: defineMessage({
      id: "auth.signIn.notice.googleRefused",
      defaultMessage:
        "Pilih akun Google dengan email yang terdaftar di Console, atau masuk dengan kode email.",
    }),
  },
  "google-unavailable": {
    tone: "error",
    title: defineMessage({
      id: "auth.signIn.notice.googleUnavailableTitle",
      defaultMessage: "Google sedang tidak bisa dihubungi",
    }),
    text: defineMessage({
      id: "auth.signIn.notice.googleUnavailable",
      defaultMessage:
        "Coba lagi beberapa menit lagi, atau masuk dengan kode email.",
    }),
  },
  "google-off": {
    tone: "error",
    title: defineMessage({
      id: "auth.signIn.notice.googleOffTitle",
      defaultMessage: "Masuk dengan Google belum tersedia",
    }),
    text: defineMessage({
      id: "auth.signIn.notice.googleOff",
      defaultMessage: "Masuk dengan kode email dulu.",
    }),
  },
};

type NoticeBannerProps = { id: string; notice: FirstPageNotice };

/** Says on the first page of the sign-in why the person is there. */
export function NoticeBanner({ id, notice }: NoticeBannerProps) {
  const intl = useIntl();
  const { tone, title, text } = notices[notice];
  return (
    <StatusBanner
      id={id}
      tone={tone}
      title={title && intl.formatMessage(title)}
    >
      <FormattedMessage {...text} />
    </StatusBanner>
  );
}
