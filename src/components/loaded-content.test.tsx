import { useQuery } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { ApiError, ApiTimeoutError } from "../lib/api/request.ts";
import { createQueryClient } from "../lib/query-client.ts";
import { Providers } from "../providers.tsx";
import { LoadedContent } from "./loaded-content.tsx";

const FAILURE = "Daftar toko belum bisa dibuka";

/** A page that shows what the API gives at that moment. */
function renderPage(
  api: { shops: string | null },
  failure = new ApiError(400),
) {
  function Page() {
    const query = useQuery<string, ApiError>({
      queryKey: ["shops"],
      queryFn: () =>
        api.shops === null
          ? Promise.reject(failure)
          : Promise.resolve(api.shops),
    });
    return (
      <LoadedContent query={query} failureTitle={FAILURE} pending="Memuat">
        {(shops) => shops}
      </LoadedContent>
    );
  }
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree: createRootRoute({ component: Page }),
    history: createMemoryHistory(),
  });
  render(
    <Providers queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { readAgain: () => queryClient.refetchQueries() };
}

const retry = () =>
  userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));

test("a read that failed can be tried again, and the focus stays in the page", async () => {
  const api = { shops: null as string | null };
  renderPage(api);
  expect(await screen.findByRole("alert")).toHaveTextContent(FAILURE);

  api.shops = "Kopi Senja";
  await retry();

  const content = await screen.findByText("Kopi Senja");
  expect(content).toHaveFocus();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test.each([
  {
    name: "the console switched off",
    failure: new ApiError(404, [
      { code: "E-100002", field: "_root", message: "Not for people." },
    ]),
    text: "Lumio sedang ada gangguan.",
  },
  {
    name: "no answer in time",
    failure: new ApiTimeoutError(),
    text: "Cek koneksi internet kamu",
  },
  {
    name: "a wait that is over",
    failure: new ApiError(
      429,
      [{ code: "E-100007", field: "_root", message: "Not for people." }],
      0,
    ),
    text: "Sekarang kamu bisa coba lagi.",
  },
])("a first read says why it failed: $name", async ({ failure, text }) => {
  renderPage({ shops: null }, failure);

  expect(await screen.findByRole("alert")).toHaveTextContent(text);
});

test("what is on the page stays when a later read fails", async () => {
  const api = { shops: "Kopi Senja" as string | null };
  const { readAgain } = renderPage(api);
  await screen.findByText("Kopi Senja");

  api.shops = null;
  await readAgain();

  await screen.findByRole("alert");
  expect(screen.getByText("Kopi Senja")).toBeInTheDocument();

  api.shops = "Kopi Senja, Kedai Mahakam";
  await retry();
  await screen.findByText("Kopi Senja, Kedai Mahakam");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
