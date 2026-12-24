import type { AnyFormApi } from "@tanstack/react-form";
import styles from "./focus-field.module.css";

// In the page from the start, because a screen reader stays silent about a live
// region that arrives together with its message.
const spokenError = document.createElement("div");
spokenError.setAttribute("role", "status");
// A dialog hides the rest of the page from a screen reader, and has fields too.
spokenError.setAttribute("data-react-aria-top-layer", "");
spokenError.className = styles.spokenError;
document.body.append(spokenError);

/** Needs the `name` of each control to be the name of its form field. */
export function focusFirstInvalidField(
  form: HTMLFormElement | null,
  formApi: AnyFormApi,
): void {
  // The state of the form and not aria-invalid, which React may set later.
  const { fieldMeta } = formApi.state;
  const controls =
    form?.querySelectorAll<HTMLInputElement | HTMLButtonElement>(
      "input[name], button[name]",
    ) ?? [];
  for (const control of controls) {
    const errors = fieldMeta[control.name]?.errors ?? [];
    const [error] = errors as { message: string }[];
    if (!error) continue;
    // A screen reader reads the error when the focus arrives in the field. It
    // does not notice a focus that stays, nor one that leaves and comes back
    // at once.
    if (control === document.activeElement) speak(error.message);
    // React writes a new error to the page in a microtask of its own, which is
    // queued already.
    else queueMicrotask(() => control.focus());
    return;
  }
}

function speak(message: string) {
  // An image with a name, as React Aria does it, so that the visible error
  // stays the only text on the page with these words.
  const error = document.createElement("div");
  error.setAttribute("role", "img");
  error.setAttribute("aria-label", message);
  spokenError.replaceChildren(error);
  // Long enough to be read, and gone before anyone comes across it later.
  setTimeout(() => error.remove(), 7000);
}
