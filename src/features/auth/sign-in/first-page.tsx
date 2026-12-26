import type { ReactNode, Ref } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import type { SignInNotice } from "../sign-in-notice.ts";

const messages = defineMessages({
  title: { id: "auth.signIn.title", defaultMessage: "Masuk ke Console" },
  email: { id: "auth.signIn.email", defaultMessage: "Email" },
  emailPlaceholder: {
    id: "auth.signIn.emailPlaceholder",
    defaultMessage: "nama@lumiopos.com",
  },
});
const noticeMessages = defineMessages({
  "session-ended": {
    id: "auth.signIn.notice.sessionEnded",
    defaultMessage: "Sesimu berakhir. Masuk lagi untuk lanjut.",
  },
  "account-ready": {
    id: "auth.signIn.notice.accountReady",
    // The code of the set-up counts as used, so the API refuses it here.
    defaultMessage:
      "Akunmu aktif. Tunggu kode berikutnya di aplikasi autentikator, lalu masuk dengan kata sandi barumu.",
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

const noticeTones = {
  "session-ended": "neutral",
  "account-ready": "success",
  expired: "neutral",
  "no-authenticator": "warning",
} as const;

/** Why a sign-in that had begun is back on its first page. */
export type Setback = "expired" | "no-authenticator";
export type FirstPageNotice = SignInNotice["kind"] | Setback;

type FirstPageHeadingProps = {
  notice: FirstPageNotice | undefined;
  noticeId: string;
  /** Takes the place of the notice. */
  failure?: ReactNode;
};

/** For the two pages that a sign-in can start with. */
export function FirstPageHeading({
  notice,
  noticeId,
  failure,
}: FirstPageHeadingProps) {
  const intl = useIntl();
  return (
    <AuthHeading
      title={intl.formatMessage(messages.title)}
      banner={
        failure ??
        (notice && (
          <StatusBanner id={noticeId} tone={noticeTones[notice]}>
            <FormattedMessage {...noticeMessages[notice]} />
          </StatusBanner>
        ))
      }
    />
  );
}

type EmailFieldProps = {
  name: string;
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  isReadOnly?: boolean;
  autoFocus: boolean;
  "aria-describedby": string | undefined;
  ref?: Ref<HTMLInputElement>;
};

export function EmailField(props: EmailFieldProps) {
  const intl = useIntl();
  return (
    <TextField
      label={intl.formatMessage(messages.email)}
      type="email"
      autoComplete="username"
      placeholder={intl.formatMessage(messages.emailPlaceholder)}
      {...props}
    />
  );
}
