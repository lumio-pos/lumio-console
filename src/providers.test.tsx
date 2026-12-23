import { render, screen } from "@testing-library/react";
import { Input, NumberField } from "react-aria-components";
import { FormattedMessage, FormattedNumber } from "react-intl";
import { expect, test } from "vitest";
import { createQueryClient } from "./lib/query-client.ts";
import { Providers } from "./providers.tsx";

// jsdom is an English browser, where an amount without the providers reads 12,500.
test("an amount has the Indonesian format in a text and in a field", () => {
  render(
    <Providers queryClient={createQueryClient()}>
      <p>
        <FormattedNumber value={12_500} />
      </p>
      <NumberField aria-label="Jumlah" defaultValue={12_500}>
        <Input />
      </NumberField>
    </Providers>,
  );

  expect(screen.getByText("12.500")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Jumlah" })).toHaveValue("12.500");
});

// Passes only because src/testing/setup.ts fails the test. Without that, no
// check reports the message, and the user reads its id in place of a text.
test.fails("a message without a text fails the test that shows it", () => {
  render(
    <Providers queryClient={createQueryClient()}>
      <FormattedMessage id="test.withoutText" />
    </Providers>,
  );
});
