import { screen, within } from "@testing-library/react";
import { http } from "msw";
import { expect, test } from "vitest";
import { NEW_SHOP_ID, SHOP_ID } from "../../../draft/support.handlers.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { SHOP_PATH, startSupport } from "../../testing/support.ts";

const TILLS = `/api/platform/tenants/${SHOP_ID}/tills`;

async function readRows() {
  await screen.findByRole("button", { name: "Kasir A Kemang" });
  const table = screen.getByRole("table", { name: "Perangkat kasir" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .slice(0, 3)
        .map((cell) => cell.textContent),
    );
}

test("every till says when it was last heard of, when it locks and what failed", async () => {
  startSupport().open(SHOP_PATH);

  expect(await readRows()).toEqual([
    ["Hari ini, 13.50Terkunci 31 Des", "Aktif", "0"],
    ["20 Des, 21.10Terkunci 27 Des", "3 hari lagi terkunci", "3"],
    ["Hari ini, 14.28Terkunci 31 Des", "Aktif", "0"],
    ["Hari ini, 14.05Terkunci 31 Des", "Aktif", "0"],
    ["15 Des, 20.45Terkunci sejak 22 Des", "Terkunci", "0"],
  ]);
});

test.each([
  ["4 days before", "2026-12-23T03:00:00Z", "Aktif"],
  ["on the day itself", "2026-12-27T03:00:00Z", "Terkunci hari ini"],
  [
    "after the moment, whatever the API said",
    "2026-12-27T14:10:01Z",
    "Terkunci",
  ],
])("the warning about the lock: %s", async (_when, now, status) => {
  const draft = startSupport();
  draft.passMinutes((Date.parse(now) - Date.now()) / 60_000);
  draft.open(SHOP_PATH);

  expect((await readRows())[1]?.[1]).toBe(status);
});

test("a till shows codes and times, and that the content is closed", async () => {
  const draft = startSupport();
  const { user } = draft.open(SHOP_PATH);

  await user.click(
    await screen.findByRole("button", { name: "Kasir A Kemang" }),
  );

  const drawer = within(await screen.findByRole("dialog", { name: "Kasir A" }));
  expect(drawer.getByText("Kemang · 3 operasi gagal")).toBeVisible();
  expect(drawer.getByText("27 Des 2026, 21.10, 3 hari lagi")).toBeVisible();
  expect(drawer.getByText("Isi operasinya tertutup")).toBeVisible();
  expect(await drawer.findAllByRole("listitem")).toHaveLength(3);
  expect(drawer.queryByRole("button", { name: /Lihat isi/ })).toBeNull();
  expect(draft.reads()).toEqual([]);
});

test("while access runs, a till leads to its failed operations", async () => {
  const draft = startSupport();
  draft.allow();
  const { user } = draft.open(SHOP_PATH);

  await user.click(
    await screen.findByRole("button", { name: "Kasir A Kemang" }),
  );
  await user.click(
    await screen.findByRole("link", { name: "Buka operasi gagal" }),
  );

  expect(
    await screen.findAllByRole("button", { name: /^Lihat isi/ }),
  ).toHaveLength(3);
  // The operations keep the outlet that the till had when it made them.
  expect(screen.getByRole("button", { name: /Semua outlet/ })).toBeVisible();
});

test("a role that may only see the tills reads no access and is told why", async () => {
  startSupport();
  const requests: string[] = [];
  apiServer.events.on("request:start", ({ request }) =>
    requests.push(new URL(request.url).pathname),
  );
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      ok(session({ permissions: ["tills.view"] })),
    ),
  );
  const { user } = renderApp(SHOP_PATH);

  await user.click(
    await screen.findByRole("button", { name: "Kasir A Kemang" }),
  );

  expect(
    await screen.findByText(
      "Peranmu tidak bisa meminta akses ke pemilik toko.",
    ),
  ).toBeVisible();
  expect(screen.queryByText("Data penjualan")).toBeNull();
  expect(requests.filter((path) => path.includes("support-access"))).toEqual(
    [],
  );
  apiServer.events.removeAllListeners();
});

test("a role without the permission does not ask for the tills", async () => {
  startSupport();
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      ok(session({ permissions: [] })),
    ),
    http.get(TILLS, () => {
      throw new Error("nobody may ask for this");
    }),
  );
  renderApp(SHOP_PATH);

  expect(await screen.findByText("Pemilik toko")).toBeVisible();
  expect(screen.queryByText("Perangkat kasir")).toBeNull();
});

test("a shop without a till says how long ago it registered", async () => {
  startSupport().open(`/shops/${NEW_SHOP_ID}`);

  expect(
    await screen.findByText(
      "Sudah 15 hari sejak mendaftar. Pemiliknya mungkin butuh bantuan memasang kasir.",
    ),
  ).toBeVisible();
});

test("a list that fails can be asked for again", async () => {
  const draft = startSupport();
  apiServer.use(http.get(TILLS, () => fail(403, "E-110011"), { once: true }));
  const { user } = draft.open(SHOP_PATH);

  await screen.findByText("Perangkat toko ini belum bisa dibuka");
  await user.click(screen.getByRole("button", { name: "Coba lagi" }));

  expect(await readRows()).toHaveLength(5);
});
