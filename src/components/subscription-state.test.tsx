import { render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, test } from "vitest";
import type { SubscriptionStatus } from "../lib/api/generated/model/index.valibot.ts";
import { SubscriptionState } from "./subscription-state.tsx";

test("a state of a later API is called unknown and does not break the page", () => {
  const state = "paused" as SubscriptionStatus["state"];
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <SubscriptionState state={state} isSuspended={false} />
    </IntlProvider>,
  );

  expect(screen.getByText("Status tidak dikenal")).toBeInTheDocument();
});
