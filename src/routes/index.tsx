import { createFileRoute } from "@tanstack/react-router";
import { defineMessages, FormattedMessage } from "react-intl";

const messages = defineMessages({
  description: {
    id: "app.home.description",
    defaultMessage: "Ini konsol untuk tim Lumio.",
  },
});

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <>
      <h1 className="lumio-text-headline">Lumio Console</h1>
      <p>
        <FormattedMessage {...messages.description} />
      </p>
    </>
  );
}
