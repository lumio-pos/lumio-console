import { CheckCircleIcon, InfoIcon } from "@phosphor-icons/react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import styles from "./toast-provider.module.css";
import { type ShowToast, ToastContext, type ToastTone } from "./use-toast.ts";

const icons = { success: CheckCircleIcon, neutral: InfoIcon };

const SHOWN_MS = 6000;

/** Shows the toasts of the pages in it, one at a time. */
export function ToastProvider({ children }: { children: ReactNode }) {
  // An object, so that the same text twice counts as a new toast.
  const [toast, setToast] = useState<{ text: string; tone: ToastTone } | null>(
    null,
  );
  const showToast = useCallback<ShowToast>(
    (text, tone = "success") => setToast({ text, tone }),
    [],
  );

  useEffect(() => {
    if (toast === null) return;
    const timer = setTimeout(() => setToast(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const Icon = toast && icons[toast.tone];
  return (
    <ToastContext value={showToast}>
      <div
        role="status"
        // A dialog hides the rest of the page from a screen reader. What it did
        // is said while it closes, so this part stays.
        data-react-aria-top-layer
        className={styles.region}
      >
        {toast && Icon && (
          <div className={styles.toast}>
            <Icon aria-hidden className={styles.icon} />
            <span className="lumio-text-body-m">{toast.text}</span>
          </div>
        )}
      </div>
      {children}
    </ToastContext>
  );
}
