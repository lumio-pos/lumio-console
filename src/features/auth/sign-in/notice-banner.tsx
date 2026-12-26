import { defineMessages, FormattedMessage } from "react-intl";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import type { SignInNotice } from "../sign-in-notice.ts";

const messages = defineMessages({
  "session-ended": {
    id: "auth.signIn.notice.sessionEnded",
    defaultMessage: "Sesimu berakhir. Masuk lagi untuk lanjut.",
  },
  "account-ready": {
    id: "auth.signIn.notice.accountReady",
    // The code of the set-up counts as used, so the API refuses it here.
    defaultMessage:
      "Akunmu aktif. Masuk dengan kode email, lalu pakai kode berikutnya di aplikasi autentikator.",
  },
  expired: {
    id: "auth.signIn.notice.expired",
    defaultMessage:
      "Waktu untuk masuk habis. Minta kode baru untuk mulai lagi.",
  },
  "no-authenticator": {
    id: "auth.signIn.notice.noAuthenticator",
    defaultMessage:
      "Akunmu belum punya autentikator, jadi belum bisa masuk di sini. Minta Owner kirim link baru.",
  },
});

const tones = {
  "session-ended": "neutral",
  "account-ready": "success",
  expired: "neutral",
  "no-authenticator": "warning",
} as const;

/** Why a sign-in that had begun is back on its first page. */
export type Setback = "expired" | "no-authenticator";
export type FirstPageNotice = SignInNotice["kind"] | Setback;

type NoticeBannerProps = { id: string; notice: FirstPageNotice };

/** Says on the first page of the sign-in why the person is there. */
export function NoticeBanner({ id, notice }: NoticeBannerProps) {
  return (
    <StatusBanner id={id} tone={tones[notice]}>
      <FormattedMessage {...messages[notice]} />
    </StatusBanner>
  );
}
