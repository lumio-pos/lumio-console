import { createFileRoute } from "@tanstack/react-router";
import { defineMessages, FormattedMessage } from "react-intl";
import styles from "../__root.module.css";

const messages = defineMessages({
  description: {
    id: "app.home.description",
    defaultMessage: "Ini konsol untuk tim Lumio.",
  },
});

export const Route = createFileRoute("/_signed-in/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className={styles.page}>
      <h1 className="lumio-text-headline">Lumio Console</h1>
      <p>
        <FormattedMessage {...messages.description} />
      </p>
    </main>
  );
}
