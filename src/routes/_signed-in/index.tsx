import { createFileRoute } from "@tanstack/react-router";
import { defineMessage, defineMessages, useIntl } from "react-intl";
import { PageHeader } from "../../components/layout/page-header.tsx";
import { Page } from "../../components/layout/page.tsx";
import { useSession } from "../../features/auth/session.ts";

const documentTitle = defineMessage({
  id: "app.home.documentTitle",
  defaultMessage: "Beranda · Lumio Console",
});
const messages = defineMessages<{
  greeting: { name: string };
  role: { role: string };
}>({
  greeting: { id: "app.home.greeting", defaultMessage: "Halo, {name}" },
  role: { id: "app.home.role", defaultMessage: "Peranmu: {role}" },
});

export const Route = createFileRoute("/_signed-in/")({
  component: HomePage,
});

function HomePage() {
  const intl = useIntl();
  const session = useSession();
  if (!session) return null;
  return (
    <Page documentTitle={intl.formatMessage(documentTitle)}>
      <PageHeader
        title={intl.formatMessage(messages.greeting, { name: session.name })}
        subtitle={intl.formatMessage(messages.role, {
          role: session.role.name,
        })}
      />
    </Page>
  );
}
