import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { I18nProvider } from "react-aria-components";
import { IntlProvider } from "react-intl";
import { expect, onTestFinished, test, vi } from "vitest";
import { DateField, type Day } from "./date-field.tsx";

const sent = vi.fn<(date: string) => void>();

function PaymentForm() {
  const [date, setDate] = useState<Day | null>(null);
  return (
    <DateField
      label="Tanggal transfer"
      name="paidOn"
      value={date}
      onChange={(next) => {
        setDate(next);
        sent(next.toString());
      }}
    />
  );
}

function renderForm() {
  sent.mockClear();
  render(
    <IntlProvider locale="id" defaultLocale="id">
      <I18nProvider locale="id-ID">
        <PaymentForm />
      </I18nProvider>
    </IntlProvider>,
  );
  return screen.getByRole("button", { name: /^Tanggal transfer/ });
}

test("the day that is picked is the day that is shown and sent", async () => {
  // 01:30 on Thursday 24 December in WIB. In New York, where the tests run, it
  // is still the 23rd.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T18:30:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  const field = renderForm();
  expect(field).toHaveAccessibleName("Tanggal transfer Pilih tanggal");

  await userEvent.click(field);
  const calendar = within(screen.getByRole("dialog"));
  expect(
    calendar.getByRole("button", {
      name: "Hari ini, Kamis, 24 Desember 2026",
    }),
  ).toHaveFocus();
  await userEvent.keyboard("{Enter}");

  expect(sent.mock.calls).toEqual([["2026-12-24"]]);
  expect(field).toHaveAccessibleName("Tanggal transfer 24 Des 2026");
  expect(field).toHaveFocus();
});

test.each(["{Enter}", "[Space]"])(
  "%s on a day gives the field the focus before the next frame",
  async (key) => {
    const field = renderForm();
    await userEvent.click(field);
    // The dialog around a field can take a focus that is lost for one frame.
    vi.useFakeTimers({ toFake: ["requestAnimationFrame"] });
    onTestFinished(() => void vi.useRealTimers());
    await userEvent.keyboard(key);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(field).toHaveFocus();
    expect(field).not.toHaveAccessibleName("Tanggal transfer Pilih tanggal");
  },
);
