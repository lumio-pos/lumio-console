import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { delay, http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import type {
  PlatformTenant,
  SubscriptionStatus,
} from "../../lib/api/generated/model/index.valibot.ts";
import { apiServer, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shop, shopDetail } from "../../testing/shops.ts";

type Answer = (asked: Record<string, string>) => Response | Promise<Response>;

/** Opens the list with this API behind it, and keeps what the list asked for. */
function openShops(url: string, answer: Answer) {
  const asked: Record<string, string>[] = [];
  apiServer.use(
    http.get("/api/platform/auth/get-session", () => ok(session())),
    http.get("/api/platform/tenants", ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      asked.push(params);
      return answer(params);
    }),
  );
  return { asked, ...renderApp(url) };
}

const shops = (total: number, ...changes: Partial<PlatformTenant>[]) =>
  ok(changes.map(shop), { total });

const findShop = (name: string) => screen.findByRole("link", { name });
const searchField = () =>
  screen.getByRole("searchbox", { name: "Cari nama toko atau nomor tagihan" });

test("a search starts at the first page, and Back leaves the list", async () => {
  const { asked, user, router } = openShops("/shops?page=2&sort=name", () =>
    shops(58, {}),
  );
  await findShop("Kopi Senja");

  await user.type(searchField(), "senja{Enter}");

  await waitFor(() =>
    expect(asked).toEqual([
      { search: "", page: "2", pageSize: "50", sort: "name" },
      { search: "senja", page: "1", pageSize: "50", sort: "name" },
    ]),
  );
  expect(router.history.length).toBe(1);
});

test("a search that still waits does not lead back from an opened shop", async () => {
  const { asked, router } = openShops("/shops", () => shops(1, {}));
  const link = await findShop("Kopi Senja");
  const answer = hold();
  const readShop = vi.fn<() => void>();
  apiServer.use(
    http.get("/api/platform/tenants/:id", async () => {
      readShop();
      await answer.released;
      return ok(shopDetail());
    }),
  );
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout"],
    shouldAdvanceTime: true,
  });
  onTestFinished(() => void vi.useRealTimers());

  fireEvent.change(searchField(), { target: { value: "kopi" } });
  fireEvent.click(link);
  await waitFor(() => expect(readShop).toHaveBeenCalled());
  await vi.advanceTimersByTimeAsync(300);
  answer.release();

  expect(
    await screen.findByRole("heading", { name: "Kopi Senja" }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe(`/shops/${shop().id}`);
  expect(asked).toHaveLength(1);
});

test("a search that waited goes on when the opened shop is left again", async () => {
  const { asked, router } = openShops("/shops", () => shops(1, {}));
  const link = await findShop("Kopi Senja");
  const readShop = vi.fn<() => void>();
  apiServer.use(
    http.get("/api/platform/tenants/:id", async () => {
      readShop();
      await delay("infinite");
      return ok(shopDetail());
    }),
  );
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout"],
    shouldAdvanceTime: true,
  });
  onTestFinished(() => void vi.useRealTimers());

  fireEvent.change(searchField(), { target: { value: "kopi" } });
  fireEvent.click(link);
  await waitFor(() => expect(readShop).toHaveBeenCalled());
  await vi.advanceTimersByTimeAsync(300);
  act(() => router.history.back());
  await vi.advanceTimersByTimeAsync(300);

  expect(searchField()).toHaveValue("kopi");
  await waitFor(() => expect(asked.at(-1)?.search).toBe("kopi"));
});

test("another order starts at the first page", async () => {
  const { asked, user } = openShops("/shops?page=2", () => shops(58, {}));
  await findShop("Kopi Senja");

  await user.click(screen.getByRole("button", { name: /Urutan toko/ }));
  await user.click(screen.getByRole("option", { name: "Nama A–Z" }));

  await waitFor(() =>
    expect(asked.at(-1)).toMatchObject({ page: "1", sort: "name" }),
  );
});

test("the rows stay, marked as old, until the next ones are there", async () => {
  const next = hold();
  const { user } = openShops("/shops", async ({ search }) => {
    if (search === "") return shops(1, {});
    await next.released;
    return shops(1, { name: "Kedai Mahakam" });
  });
  await findShop("Kopi Senja");

  await user.type(searchField(), "kedai{Enter}");
  const table = screen.getByRole("table", { name: "Toko" });
  await waitFor(() => expect(table).toHaveAttribute("aria-busy", "true"));
  expect(within(table).getByText("Kopi Senja")).toBeInTheDocument();

  next.release();
  await findShop("Kedai Mahakam");
  expect(table).toHaveAttribute("aria-busy", "false");
  expect(within(table).queryByText("Kopi Senja")).not.toBeInTheDocument();
});

test("a page after the end leads to the last one", async () => {
  const { router } = openShops("/shops?page=9&sort=name", ({ page }) =>
    page === "2" ? shops(58, {}) : shops(58),
  );

  await findShop("Kopi Senja");
  expect(router.state.location.search).toMatchObject({ page: 2, sort: "name" });
  expect(router.history.length).toBe(1);
});

test("a broken address opens the list, and digits are a search", async () => {
  const { asked } = openShops("/shops?page=-1&sort=total&search=100112", () =>
    shops(1, {}),
  );

  await findShop("Kopi Senja");
  expect(searchField()).toHaveValue("100112");
  expect(asked).toEqual([
    { search: "100112", page: "1", pageSize: "50", sort: "-createdAt" },
  ]);
});

test("a search without a shop can be taken back", async () => {
  const { user } = openShops("/shops?search=warung", ({ search }) =>
    search === "" ? shops(1, {}) : shops(0),
  );
  await screen.findByText(/yang cocok dengan “warung”/);

  await user.click(screen.getByText("Hapus pencarian"));

  await findShop("Kopi Senja");
  expect(searchField()).toHaveValue("");
  expect(screen.getByRole("main")).toHaveFocus();
});

test("each state has the WIB date that counts for it", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  const row = (
    name: string,
    subscriptionStatus: PlatformTenant["subscriptionStatus"],
  ) => ({ id: crypto.randomUUID(), name, subscriptionStatus });
  const changedAt = "2026-12-03T17:30:00.000Z";
  openShops("/shops", () =>
    shops(
      4,
      row("A", {
        state: "trial",
        sellingAllowed: true,
        // At the hour of the sign-up, 01:00 on 8 January in WIB.
        stateEndsAt: "2027-01-07T18:00:00.000Z",
        changedAt,
        suspendedAt: null,
      }),
      row("B", {
        state: "active",
        sellingAllowed: true,
        // The first moment of January in WIB.
        stateEndsAt: "2026-12-31T17:00:00.000Z",
        changedAt,
        suspendedAt: null,
      }),
      row("C", {
        state: "grace",
        sellingAllowed: true,
        stateEndsAt: "2026-12-24T17:00:00.000Z",
        changedAt,
        suspendedAt: null,
      }),
      row("D", {
        state: "read_only",
        sellingAllowed: false,
        stateEndsAt: null,
        changedAt,
        suspendedAt: null,
      }),
    ),
  );
  await findShop("A");

  const cells = screen
    .getAllByRole("row")
    .slice(1)
    .map((shown) => {
      const [state, end] = within(shown).getAllByRole("cell");
      return [state?.textContent, end?.textContent];
    });
  expect(cells).toEqual([
    ["Masa coba", "8 Jan 202715 hari lagi"],
    ["Aktif", "31 Des 20267 hari lagi"],
    ["Masa tenggang", "24 Des 2026Hari ini"],
    ["Tidak aktif", "—Berhenti 4 Des 2026"],
  ]);
});

test("a name with markup is plain text in the list and on the page of the shop", async () => {
  const name = '<img src=x onerror="alert(1)">';
  apiServer.use(
    http.get(`/api/platform/tenants/${shop().id}`, () =>
      ok(shopDetail({ name })),
    ),
  );
  const { user } = openShops("/shops", () => shops(1, { name }));

  await user.click(await findShop(name));

  expect(
    await screen.findByRole("heading", { level: 1, name }),
  ).toBeInTheDocument();
  expect(document.querySelector("img[src=x]")).toBeNull();
});

test("a shop from an API that knows no suspension is not suspended", async () => {
  const { suspendedAt: _, ...status } = shop().subscriptionStatus;
  const {
    suspension: _suspension,
    lastExtension: _lastExtension,
    graceEndsBefore: _graceEndsBefore,
    ...detail
  } = shopDetail();
  const { user } = openShops("/shops", () =>
    shops(1, { subscriptionStatus: status as SubscriptionStatus }),
  );
  apiServer.use(
    http.get("/api/platform/tenants/:id", () =>
      ok({ ...detail, subscription: { ...detail.subscription, status } }),
    ),
  );

  const link = await findShop("Kopi Senja");
  expect(screen.getByRole("row", { name: /Kopi Senja/ })).not.toHaveTextContent(
    "Dibekukan",
  );
  await user.click(link);
  await user.click(await screen.findByRole("button", { name: /^Aksi untuk/ }));
  await user.click(screen.getByRole("menuitem", { name: "Bekukan toko" }));

  expect(
    screen.getByRole("dialog", { name: "Bekukan Kopi Senja?" }),
  ).toBeInTheDocument();
});

test("a filter by state keeps the search, and a suspended shop says since when", async () => {
  const { asked, user, router } = openShops("/shops?search=senja&page=2", () =>
    shops(1, {
      subscriptionStatus: {
        ...shop().subscriptionStatus,
        suspendedAt: "2026-12-24T08:10:00.000Z",
      },
    }),
  );
  await findShop("Kopi Senja");
  expect(screen.getByRole("row", { name: /Kopi Senja/ })).toHaveTextContent(
    "Dibekukan31 Jan 2027Dibekukan 24 Des 2026",
  );

  await user.click(screen.getByRole("button", { name: /Status toko/ }));
  await user.click(screen.getByRole("option", { name: "Dibekukan" }));

  await waitFor(() =>
    expect(asked.at(-1)).toEqual({
      search: "senja",
      page: "1",
      pageSize: "50",
      state: "suspended",
      sort: "-createdAt",
    }),
  );
  await user.click(screen.getByRole("button", { name: "Hapus filter" }));
  expect(screen.getByRole("main")).toHaveFocus();
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ search: "senja" }),
  );
});

test("a state that no shop is in says so, and shows every shop again", async () => {
  const { user } = openShops("/shops?state=suspended", ({ state }) =>
    state ? shops(0) : shops(1, {}),
  );
  await screen.findByText("Tidak ada toko dengan status Dibekukan.");

  await user.click(
    within(screen.getByRole("main")).getAllByRole("button", {
      name: "Hapus filter",
    })[1],
  );

  expect(await findShop("Kopi Senja")).toBeInTheDocument();
});
