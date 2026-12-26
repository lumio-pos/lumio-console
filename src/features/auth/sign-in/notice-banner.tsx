import type { ComponentProps } from "react";
import {
  defineMessage,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import { FailureBanner } from "../../../components/failure-banner.tsx";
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
  | "google-off"
  | "passkey-incomplete"
  | "passkey-refused"
  | "passkey-refused-app"
  | "passkey-refused-only"
  | "passkey-unsupported";
export type FirstPageNotice = SignInNotice["kind"] | Setback;

const passkeyRefusedTitle = defineMessage({
  id: "auth.signIn.notice.passkeyRefusedTitle",
  defaultMessage: "Passkey ini tidak bisa dipakai",
});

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
  "passkey-ready": {
    tone: "success",
    text: defineMessage({
      id: "auth.signIn.notice.passkeyReady",
      defaultMessage: "Akunmu aktif. Masuk dengan passkey yang baru kamu buat.",
    }),
  },
  "passkey-in-doubt": {
    tone: "warning",
    text: defineMessage({
      id: "auth.signIn.notice.passkeyInDoubt",
      defaultMessage:
        "Akunmu mungkin sudah aktif. Coba masuk dengan passkey tadi. Kalau ditolak, minta Owner kirim link baru.",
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
  "passkey-incomplete": {
    tone: "error",
    title: defineMessage({
      id: "auth.signIn.notice.passkeyIncompleteTitle",
      defaultMessage: "Masuk dengan passkey belum selesai",
    }),
    text: defineMessage({
      id: "auth.signIn.notice.passkeyIncomplete",
      defaultMessage: "Coba lagi, atau pakai cara lain.",
    }),
  },
  "passkey-refused": {
    tone: "error",
    title: passkeyRefusedTitle,
    text: defineMessage({
      id: "auth.signIn.notice.passkeyRefused",
      defaultMessage: "Pakai passkey lain, atau masuk dengan kode email.",
    }),
  },
  "passkey-refused-app": {
    tone: "error",
    title: passkeyRefusedTitle,
    text: defineMessage({
      id: "auth.signIn.notice.passkeyRefusedApp",
      defaultMessage: "Pakai passkey lain, atau ketik kode autentikator.",
    }),
  },
  "passkey-refused-only": {
    tone: "error",
    title: passkeyRefusedTitle,
    text: defineMessage({
      id: "auth.signIn.notice.passkeyRefusedOnly",
      defaultMessage: "Pakai passkey lain, atau minta Owner kirim link baru.",
    }),
  },
  "passkey-unsupported": {
    tone: "warning",
    text: defineMessage({
      id: "auth.signIn.notice.passkeyUnsupported",
      defaultMessage:
        "Browser ini tidak bisa memakai passkey. Buka Console di browser lain.",
    }),
  },
};

type SignInBannerProps = {
  failure: Error | null;
  notice: FirstPageNotice | undefined;
  /** Of the notice. */
  id?: string;
};

/** What went wrong, or else why the person is on this page. */
export function SignInBanner({ failure, notice, id }: SignInBannerProps) {
  if (failure) return <FailureBanner error={failure} />;
  // With the key a new one scrolls into view.
  return notice && <NoticeBanner key={notice} id={id} notice={notice} />;
}

type NoticeBannerProps = { id: string | undefined; notice: FirstPageNotice };

function NoticeBanner({ id, notice }: NoticeBannerProps) {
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
