import {
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, onTestFinished, test, vi } from "vitest";
import { SearchField } from "./search-field.tsx";

/** The test is the page: it decides when the address follows a search. */
function renderField() {
  vi.useFakeTimers();
  onTestFinished(() => void vi.useRealTimers());
  const searches: string[] = [];
  const router = createRouter({ routeTree: createRootRoute() });
  const page = (search: string) => (
    <RouterContextProvider router={router}>
      <IntlProvider locale="id" defaultLocale="id">
        <SearchField
          label="Cari toko"
          value={search}
          onSearch={(text) => searches.push(text)}
        />
      </IntlProvider>
    </RouterContextProvider>
  );
  const { rerender } = render(page(""));
  const field = screen.getByRole("searchbox", { name: "Cari toko" });
  return {
    searches,
    field,
    changeAddress: (search: string) => rerender(page(search)),
  };
}

function pass(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** Leaves the time between two keys behind each text. */
function type(field: HTMLElement, ...texts: string[]) {
  for (const value of texts) {
    fireEvent.change(field, { target: { value } });
    pass(200);
  }
}

test("typing searches once after the last key, and Enter at once", () => {
  const { searches, field } = renderField();

  type(field, "k", "ko", "kop");
  expect(searches).toEqual([]);
  // The space at the end is no other search.
  type(field, "kop ");
  pass(1000);
  expect(searches).toEqual(["kop"]);

  type(field, "kopi");
  fireEvent.keyDown(field, { key: "Enter" });
  expect(searches).toEqual(["kop", "kopi"]);
  pass(1000);
  expect(searches).toHaveLength(2);
});

test("a key that is typed before the address follows is not lost", () => {
  const { searches, field, changeAddress } = renderField();
  type(field, "kopi");
  pass(1000);

  type(field, "kopis");
  changeAddress("kopi");

  expect(field).toHaveValue("kopis");
  pass(1000);
  expect(searches).toEqual(["kopi", "kopis"]);
});

test("Back brings the search of that address into the field", () => {
  const { searches, field, changeAddress } = renderField();
  type(field, "kopi");
  pass(1000);
  changeAddress("kopi");

  changeAddress("");

  expect(field).toHaveValue("");
  pass(1000);
  expect(searches).toEqual(["kopi"]);
});
