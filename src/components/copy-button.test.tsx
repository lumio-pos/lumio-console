import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { IntlProvider } from "react-intl";
import { expect, test } from "vitest";
import { CopyButton } from "./copy-button.tsx";

test("a second copy works on a page that the browser has translated", async () => {
  const user = userEvent.setup();
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <CopyButton text="dewi@example.com">Salin email</CopyButton>
    </IntlProvider>,
  );
  await user.click(screen.getByRole("button", { name: "Salin email" }));
  // A translator puts each text into an element of its own.
  const { firstChild: text } = await screen.findByText("Tersalin.");
  const translated = document.createElement("font");
  (text as Text).replaceWith(translated);
  translated.append(text as Text);

  await user.click(screen.getByRole("button", { name: "Salin email" }));

  expect(await screen.findByText("Tersalin.")).toBeInTheDocument();
});
