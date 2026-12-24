import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  type MessageDescriptor,
  useIntl,
} from "react-intl";
import profileLocked from "../../assets/status-profile-locked.svg";
import { ButtonLink } from "../ui/button/button-link.tsx";
import { PageHeader } from "./page-header.tsx";
import { Page } from "./page.tsx";
import type { SidebarItem } from "./sidebar.tsx";
import { StateCard } from "./state-card.tsx";

const messages = defineMessages<{
  documentTitle: { page: string };
  title: { page: string };
  home: { page: string };
}>({
  documentTitle: {
    id: "app.noAccess.documentTitle",
    defaultMessage: "{page} · Lumio Console",
  },
  title: {
    id: "app.noAccess.title",
    defaultMessage: "Kamu tidak punya akses ke {page}",
  },
  home: { id: "app.noAccess.home", defaultMessage: "Ke {page}" },
});
const descriptionMessage = defineMessage({
  id: "app.noAccess.description",
  defaultMessage:
    "Peranmu tidak bisa membuka halaman ini. Kalau kamu perlu membukanya, minta Owner mengubah peranmu.",
});

type NoAccessPageProps = {
  name: MessageDescriptor;
  /** A page that every role may open. */
  home: SidebarItem;
};

/** Stands in for a page that the role may not open. */
export function NoAccessPage({ name, home }: NoAccessPageProps) {
  const intl = useIntl();
  const page = intl.formatMessage(name);
  return (
    <Page documentTitle={intl.formatMessage(messages.documentTitle, { page })}>
      <PageHeader title={page} />
      <StateCard
        illustration={profileLocked}
        title={intl.formatMessage(messages.title, { page })}
        headingLevel={2}
        action={
          <ButtonLink to={home.to}>
            <FormattedMessage
              {...messages.home}
              values={{ page: intl.formatMessage(home.name) }}
            />
          </ButtonLink>
        }
      >
        <FormattedMessage {...descriptionMessage} />
      </StateCard>
    </Page>
  );
}
