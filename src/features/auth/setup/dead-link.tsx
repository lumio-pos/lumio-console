import {
  defineMessages,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import profileLocked from "../../../assets/status-profile-locked.svg";
import { ButtonLink } from "../../../components/ui/button/button-link.tsx";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import styles from "./dead-link.module.css";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.deadLink.documentTitle",
    defaultMessage: "Link tidak berlaku lagi · Lumio Console",
  },
  title: {
    id: "auth.setup.deadLink.title",
    defaultMessage: "Link ini tidak berlaku lagi",
  },
  intro: {
    id: "auth.setup.deadLink.intro",
    defaultMessage:
      "Link aktivasi berlaku 24 jam dan hanya bisa dipakai sekali. Minta Owner mengirim link baru.",
  },
  noLinkDocumentTitle: {
    id: "auth.setup.noLink.documentTitle",
    defaultMessage: "Buka lagi link aktivasimu · Lumio Console",
  },
  noLinkTitle: {
    id: "auth.setup.noLink.title",
    defaultMessage: "Buka lagi link aktivasimu",
  },
  noLinkIntro: {
    id: "auth.setup.noLink.intro",
    defaultMessage:
      "Halaman ini hanya bisa dibuka dari link yang dikirim Owner. Kalau linknya tidak berlaku lagi, minta Owner mengirim link baru.",
  },
  toSignIn: {
    id: "auth.setup.deadLink.toSignIn",
    defaultMessage: "Ke halaman masuk",
  },
});

/** Only for a link that the API has refused. */
export function DeadLink() {
  return (
    <LinkCard
      documentTitle={messages.documentTitle}
      title={messages.title}
      intro={messages.intro}
    />
  );
}

/** The link in the mail may still work, so this must not call it dead. */
export function NoLink() {
  return (
    <LinkCard
      documentTitle={messages.noLinkDocumentTitle}
      title={messages.noLinkTitle}
      intro={messages.noLinkIntro}
    />
  );
}

type LinkCardProps = Record<
  "documentTitle" | "title" | "intro",
  MessageDescriptor
>;

function LinkCard({ documentTitle, title, intro }: LinkCardProps) {
  const intl = useIntl();
  return (
    <AuthLayout>
      <title>{intl.formatMessage(documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(title)}>
        <FormattedMessage {...intro} />
      </AuthHeading>
      <AuthCard>
        <img
          src={profileLocked}
          alt=""
          width={160}
          height={160}
          className={styles.illustration}
        />
        {/* Replaces this page, so Back does not open it again. */}
        <ButtonLink to="/sign-in" replace variant="secondary" isFullWidth>
          <FormattedMessage {...messages.toSignIn} />
        </ButtonLink>
      </AuthCard>
    </AuthLayout>
  );
}
