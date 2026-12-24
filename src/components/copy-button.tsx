import { CopyIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { defineMessages, FormattedMessage } from "react-intl";
import { Button } from "./ui/button/button.tsx";
import styles from "./copy-button.module.css";

const messages = defineMessages({
  copied: { id: "app.copyButton.copied", defaultMessage: "Tersalin." },
  failed: {
    id: "app.copyButton.failed",
    defaultMessage: "Tidak bisa menyalin. Pilih teksnya, lalu salin sendiri.",
  },
});

type CopyButtonProps = {
  text: string;
  /** The label. */
  children: ReactNode;
};

/** Copies a text, and says beside it whether that worked. */
export function CopyButton({ text, children }: CopyButtonProps) {
  const [outcome, setOutcome] = useState<keyof typeof messages | null>(null);

  async function copy() {
    // Emptied first, so that a screen reader also hears a second "Tersalin".
    setOutcome(null);
    try {
      await navigator.clipboard.writeText(text);
      setOutcome("copied");
    } catch {
      setOutcome("failed");
    }
  }

  return (
    <div className={styles.copy}>
      <Button
        variant="secondary"
        size="small"
        icon={<CopyIcon />}
        onPress={() => void copy()}
      >
        {children}
      </Button>
      <div role="status" className="lumio-text-body-m">
        {/* React must not remove a bare text: a translator of the browser
            moves it, and then the whole page fails. */}
        {outcome && (
          <span>
            <FormattedMessage {...messages[outcome]} />
          </span>
        )}
      </div>
    </div>
  );
}
