import { CopyIcon } from "@phosphor-icons/react";
import { type ReactNode, useState } from "react";
import { defineMessages, FormattedMessage } from "react-intl";
import { Button } from "../../../components/ui/button/button.tsx";
import styles from "./copy-button.module.css";

const messages = defineMessages({
  copied: { id: "auth.setup.copy.copied", defaultMessage: "Tersalin." },
  failed: {
    id: "auth.setup.copy.failed",
    defaultMessage: "Tidak bisa menyalin. Pilih teksnya, lalu salin sendiri.",
  },
});

type CopyButtonProps = {
  text: string;
  /** For a place beside the text. */
  isIconOnly?: boolean;
  /** The label. */
  children: ReactNode;
};

export function CopyButton({
  text,
  isIconOnly = false,
  children,
}: CopyButtonProps) {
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
    <>
      <Button
        {...(isIconOnly
          ? { variant: "ghost", size: "small", isIconOnly }
          : { variant: "secondary", isFullWidth: true })}
        icon={<CopyIcon />}
        onPress={() => void copy()}
      >
        {children}
      </Button>
      <div role="status" className={`lumio-text-body-m ${styles.outcome}`}>
        {/* React must not remove a bare text: a translator of the browser
            moves it, and then the whole page fails. */}
        {outcome && (
          <span>
            <FormattedMessage {...messages[outcome]} />
          </span>
        )}
      </div>
    </>
  );
}
