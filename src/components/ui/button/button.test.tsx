import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { IntlProvider } from "react-intl";
import { expect, test, vi } from "vitest";
import { Button } from "./button.tsx";

function renderWithIntl(ui: ReactNode) {
  const user = userEvent.setup();
  render(
    <IntlProvider locale="id" defaultLocale="id">
      {ui}
    </IntlProvider>,
  );
  return user;
}

// Pending from the first press or submit on, like a request that never ends.
function PendingAfterPress({ onPress }: { onPress: () => void }) {
  const [isPending, setIsPending] = useState(false);
  return (
    <Button
      isPending={isPending}
      onPress={() => {
        onPress();
        setIsPending(true);
      }}
    >
      Simpan
    </Button>
  );
}

function PendingAfterSubmit({ onSubmit }: { onSubmit: () => void }) {
  const [isPending, setIsPending] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
        setIsPending(true);
      }}
    >
      <input aria-label="Email" />
      <Button type="submit" isPending={isPending}>
        Kirim
      </Button>
    </form>
  );
}

test("a pending button ignores a second press by mouse and by keyboard", async () => {
  const onPress = vi.fn();
  const user = renderWithIntl(<PendingAfterPress onPress={onPress} />);

  await user.click(screen.getByRole("button", { name: "Simpan" }));
  await user.click(screen.getByRole("button", { name: /^Memuat/ }));
  await user.keyboard("{Enter} ");

  expect(onPress).toHaveBeenCalledTimes(1);
});

test("a pending submit button stops a second submit by mouse and by Enter", async () => {
  const onSubmit = vi.fn();
  const user = renderWithIntl(<PendingAfterSubmit onSubmit={onSubmit} />);

  await user.type(screen.getByRole("textbox", { name: "Email" }), "{Enter}");
  await user.keyboard("{Enter}");
  await user.click(screen.getByRole("button", { name: /^Memuat/ }));

  expect(onSubmit).toHaveBeenCalledTimes(1);
});
