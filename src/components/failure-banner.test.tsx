import { act, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, onTestFinished, test, vi } from "vitest";
import { ApiError } from "../lib/api/request.ts";
import { FailureBanner } from "./failure-banner.tsx";

const tooManyTries = (retryAfterSeconds: number) =>
  new ApiError(
    429,
    [{ code: "E-100007", field: "_root", message: "Not for people." }],
    retryAfterSeconds,
  );

function renderBanner(error: Error) {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const banner = (shown: Error) => (
    <IntlProvider locale="id" defaultLocale="id">
      <FailureBanner error={shown} />
    </IntlProvider>
  );
  const { rerender } = render(banner(error));
  return { show: (next: Error) => rerender(banner(next)) };
}

const pass = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

test("the wait after too many tries goes away when it is over, also after a sleep of the computer", () => {
  const { show } = renderBanner(tooManyTries(61));
  expect(screen.getByRole("alert")).toHaveTextContent("Tunggu 2 menit.");

  pass(60_000);
  expect(screen.getByRole("alert")).toBeInTheDocument();
  pass(1000);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  show(tooManyTries(480));
  expect(screen.getByRole("alert")).toHaveTextContent("Tunggu 8 menit.");
  // The clock goes on while no timer fires.
  vi.setSystemTime(Date.now() + 480_000);
  pass(1000);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the end of an older wait leaves a newer failure on the page", () => {
  const { show } = renderBanner(tooManyTries(60));

  show(new ApiError(503));
  pass(120_000);

  expect(screen.getByRole("alert")).toBeInTheDocument();
});
