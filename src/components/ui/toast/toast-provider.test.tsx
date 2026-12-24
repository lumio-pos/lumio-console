import { act, fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, onTestFinished, test, vi } from "vitest";
import { Dialog } from "../dialog/dialog.tsx";
import { ToastProvider } from "./toast-provider.tsx";
import { useToast } from "./use-toast.ts";

function ToastButton({ text }: { text: string }) {
  const showToast = useToast();
  return (
    <button type="button" onClick={() => showToast(text)}>
      {text}
    </button>
  );
}

function pass(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

test("a toast is said also while a dialog hides the page, and goes away by itself", () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <ToastProvider>
        <Dialog title="Ubah peran" onClose={() => {}}>
          <ToastButton text="Peran diubah" />
          <ToastButton text="Undangan dikirim" />
        </Dialog>
      </ToastProvider>
    </IntlProvider>,
  );
  const said = screen.getByRole("status");
  expect(said).toBeEmptyDOMElement();

  fireEvent.click(screen.getByRole("button", { name: "Peran diubah" }));
  expect(said).toHaveTextContent("Peran diubah");

  // The next one takes its place, and has its whole time.
  pass(4000);
  fireEvent.click(screen.getByRole("button", { name: "Undangan dikirim" }));
  pass(4000);
  expect(said).toHaveTextContent("Undangan dikirim");
  expect(said).not.toHaveTextContent("Peran diubah");

  pass(4000);
  expect(said).toBeEmptyDOMElement();
});
