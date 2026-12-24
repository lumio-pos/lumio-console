import { act, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, onTestFinished, test, vi } from "vitest";
import { ApiError } from "../lib/api/request.ts";
import { FailureBanner } from "./failure-banner.tsx";

const pass = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

test("the wait after too many tries counts down and goes away, also after a sleep of the computer", () => {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const tooManyTries = new ApiError(
    429,
    [{ code: "E-100007", field: "_root", message: "Not for people." }],
    480,
  );
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <FailureBanner error={tooManyTries} />
    </IntlProvider>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Coba lagi 8 menit lagi.",
  );

  pass(60_000);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Coba lagi 7 menit lagi.",
  );

  // The clock goes on while no timer fires.
  vi.setSystemTime(Date.now() + 420_000);
  pass(1000);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
