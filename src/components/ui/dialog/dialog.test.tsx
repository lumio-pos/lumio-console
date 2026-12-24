import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { expect, test } from "vitest";
import { Button } from "../button/button.tsx";
import { Dialog } from "./dialog.tsx";
import { IntlProvider } from "react-intl";

type PageProps = { isBusy?: boolean; hasOpener?: boolean };

function Page({ isBusy, hasOpener = true }: PageProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <IntlProvider locale="id" defaultLocale="id">
      <main id="content" tabIndex={-1}>
        {hasOpener && <Button onPress={() => setIsOpen(true)}>Buka</Button>}
        {isOpen && (
          <Dialog
            title="Tandai lunas?"
            isBusy={isBusy}
            onClose={() => setIsOpen(false)}
          >
            <input aria-label="Referensi" />
          </Dialog>
        )}
      </main>
    </IntlProvider>
  );
}

async function openDialog() {
  const { rerender } = render(<Page />);
  await userEvent.click(screen.getByRole("button", { name: "Buka" }));
  const dialog = screen.getByRole("dialog", { name: "Tandai lunas?" });
  return { rerender, dialog };
}

test("nothing closes a dialog while it sends", async () => {
  const { rerender, dialog } = await openDialog();

  rerender(<Page isBusy />);
  await userEvent.keyboard("{Escape}");
  expect(dialog).toBeInTheDocument();

  rerender(<Page />);
  await userEvent.keyboard("{Escape}");
  expect(dialog).not.toBeInTheDocument();
});

test("the focus goes back to the button that opened a dialog, or to the page without it", async () => {
  const { rerender } = await openDialog();
  await userEvent.keyboard("{Escape}");
  const opener = screen.getByRole("button", { name: "Buka" });
  await waitFor(() => expect(opener).toHaveFocus());

  await userEvent.click(opener);
  rerender(<Page hasOpener={false} />);
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});
