import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { IntlProvider } from "react-intl";
import { expect, test } from "vitest";
import { PasswordField } from "./password-field.tsx";

function Field({ isReadOnly }: { isReadOnly?: boolean }) {
  const [value, setValue] = useState("teh-manis-sore");
  return (
    <IntlProvider locale="id" defaultLocale="id">
      <PasswordField
        label="Kata sandi"
        passwordName="kata sandi"
        value={value}
        onChange={setValue}
        isReadOnly={isReadOnly}
      />
    </IntlProvider>
  );
}

const getField = () => screen.getByLabelText("Kata sandi");
const showPassword = () =>
  userEvent.click(screen.getByRole("button", { name: "Tampilkan kata sandi" }));

test("a password that is shown stays away from spell checkers", async () => {
  render(<Field />);

  await showPassword();

  expect(getField()).toHaveAttribute("type", "text");
  expect(getField()).toHaveAttribute("spellcheck", "false");
});

test("a password that is shown hides while it is sent, and stays hidden", async () => {
  const { rerender } = render(<Field />);
  await showPassword();

  rerender(<Field isReadOnly />);
  expect(getField()).toHaveAttribute("type", "password");
  rerender(<Field />);
  expect(getField()).toHaveAttribute("type", "password");
});
