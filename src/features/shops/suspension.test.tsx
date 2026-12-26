import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { createHandlers, draftShops } from "../../../draft/extend.handlers.ts";
import type { PlatformTenantDetail } from "../../lib/api/generated/model/index.valibot.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { shopDetail } from "../../testing/shops.ts";

const suspension = {
  at: "2026-12-23T08:10:00.000Z",
  actorName: "Maya Kartika",
  reason: "Tiga laporan penipuan dari pembeli",
};

beforeEach(() => {
  // 15:10 on 24 December in WIB.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T08:10:00Z") });
  onTestFinished(() => void vi.useRealTimers());
});

/** Maya is an Owner, and Bagas is not. */
function openShop(
  person: "Maya Kartika" | "Bagas Prakoso",
  shop: keyof typeof draftShops = "active",
) {
  apiServer.use(...createHandlers({ signedInAs: person }));
  return renderApp(`/shops/${draftShops[shop]}`);
}

type User = ReturnType<typeof openShop>["user"];

const dialog = () => within(screen.getByRole("dialog"));
const reasonField = () => dialog().getByRole("textbox", { name: "Alasan" });

async function openFromMenu(user: User, item: string) {
  await user.click(await screen.findByRole("button", { name: /^Aksi untuk/ }));
  await user.click(screen.getByRole("menuitem", { name: item }));
}

async function sendReason(user: User, reason: string) {
  await user.click(reasonField());
  await user.paste(reason);
  await user.keyboard("{Enter}");
}

/** Names and values, as the box of the dialog lists them. */
const effects = () =>
  dialog()
    .getAllByRole("term")
    .map((name) => [name.textContent, name.nextElementSibling?.textContent]);

test("an Owner suspends a shop with a reason, and its dates run on", async () => {
  const { user } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  expect(effects()).toEqual([
    ["Kasir", "Berhenti jualan saat sinkron, maks. 7 hari"],
    ["Data", "Tidak bisa diubah. Laporan dan ekspor tetap terbuka"],
    ["Tagihan", "Tetap berjalan seperti biasa"],
    ["Masa aktif", "Tetap berjalan sampai 13 Jan 2027"],
  ]);

  await sendReason(user, "  ");
  expect(reasonField()).toHaveAccessibleDescription("Tulis alasannya dulu.");
  await sendReason(user, "Tiga laporan penipuan dari pembeli");

  const banner = await screen.findByRole("alert");
  expect(banner).toHaveTextContent(
    "Toko dibekukan sejak hari ini, 15.10Tiga laporan penipuan dari pembeli. Dibekukan oleh Maya Kartika.",
  );
  expect(screen.getByText("Dibekukan")).toBeVisible();
  expect(screen.queryByText("Aktif")).not.toBeInTheDocument();
  expect(
    screen.getByText("Masa aktif tetap berjalan sampai 13 Jan 2027"),
  ).toBeVisible();
  expect(
    screen.getByText("Tagihan tetap berjalan selama toko dibekukan."),
  ).toBeVisible();
});

test("an Owner ends a suspension from the banner", async () => {
  apiServer.use(...createHandlers({ signedInAs: "Maya Kartika" }));
  await fetch(`/api/platform/tenants/${draftShops.active}/suspend`, {
    method: "POST",
    body: JSON.stringify({ reason: suspension.reason }),
  });
  const { user } = renderApp(`/shops/${draftShops.active}`);
  const banner = await screen.findByRole("alert");

  await user.click(
    within(banner).getByRole("button", { name: "Aktifkan lagi" }),
  );
  expect(effects()).toEqual([
    ["Status", "Kembali Aktif sampai 13 Jan 2027"],
    ["Kasir", "Bisa jualan lagi setelah sinkron"],
    ["Tagihan", "Tetap berjalan seperti biasa"],
  ]);
  await sendReason(user, "Laporan sudah selesai");

  await screen.findByText("Toko Sembako Sumber Rejeki tidak dibekukan lagi");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByText("Aktif")).toBeVisible();
  // The button that opened the dialog is gone.
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

test("a stopped shop can be suspended, and does not sell after it either", async () => {
  const { user } = openShop("Maya Kartika", "readOnly");
  await openFromMenu(user, "Bekukan toko");
  expect(effects()).toEqual([
    ["Kasir", "Tetap tidak bisa jualan"],
    ["Data", "Tidak bisa diubah. Laporan dan ekspor tetap terbuka"],
    ["Tagihan", "Tetap berjalan seperti biasa"],
  ]);
  expect(screen.getByText("Data dihapus")).toBeInTheDocument();
  await sendReason(user, "Penipuan");
  await screen.findByRole("alert");
  // A suspension alone deletes nothing.
  expect(screen.queryByText("Data dihapus")).not.toBeInTheDocument();

  await openFromMenu(user, "Aktifkan lagi");

  expect(effects()).toEqual([
    ["Status", "Kembali Tidak aktif"],
    ["Kasir", "Tetap tidak bisa jualan"],
    ["Tagihan", "Tetap berjalan seperti biasa"],
  ]);
});

test("a suspended shop is not extended", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await screen.findByRole("button", { name: "Perpanjang masa tenggang" });
  await openFromMenu(user, "Bekukan toko");
  await sendReason(user, "Penipuan");

  await screen.findByRole("alert");

  expect(
    screen.queryByRole("button", { name: "Perpanjang masa tenggang" }),
  ).not.toBeInTheDocument();
});

function answerShop(changes: Partial<PlatformTenantDetail>) {
  apiServer.use(
    http.get(`*/api/platform/tenants/${draftShops.active}`, () =>
      ok(shopDetail({ id: draftShops.active, ...changes })),
    ),
  );
}

test("another role sees the suspension and can do nothing about it", async () => {
  openShop("Bagas Prakoso");
  answerShop({ suspension });

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Toko dibekukan sejak 23 Des 2026, 15.10",
  );

  expect(
    screen.queryByRole("button", { name: "Aktifkan lagi" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /^Aksi untuk/ }),
  ).not.toBeInTheDocument();
});

test("a shop that another Owner has suspended meanwhile shows it", async () => {
  const { user } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  answerShop({ suspension });
  apiServer.use(http.post("*/suspend", () => fail(409, "E-700023")));

  await sendReason(user, "Penipuan");

  await screen.findByText("Toko ini sudah dibekukan");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Dibekukan oleh Maya Kartika.",
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a suspension that another Owner has ended meanwhile is gone", async () => {
  const { user } = openShop("Maya Kartika");
  answerShop({ suspension });
  await user.click(
    await screen.findByRole("button", { name: "Aktifkan lagi" }),
  );
  answerShop({});
  apiServer.use(http.post("*/unsuspend", () => fail(409, "E-700024")));

  await sendReason(user, "Selesai");

  await screen.findByText("Pembekuan ini sudah diakhiri");
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
});

test("an old dialog does not end a newer suspension", async () => {
  const { user } = openShop("Maya Kartika");
  answerShop({ suspension });
  await user.click(
    await screen.findByRole("button", { name: "Aktifkan lagi" }),
  );
  const newer = { ...suspension, at: "2026-12-24T07:00:00.000Z" };
  answerShop({ suspension: { ...newer, reason: "Penipuan baru" } });
  const sent = vi.fn<(body: unknown) => void>();
  apiServer.use(
    http.post("*/unsuspend", async ({ request }) => {
      sent(await request.json());
      return fail(409, "E-700024");
    }),
  );

  await sendReason(user, "Selesai");

  await screen.findByText("Pembekuan ini sudah diakhiri");
  expect(sent.mock.calls).toEqual([
    [{ reason: "Selesai", suspendedAt: suspension.at }],
  ]);
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Penipuan baru."),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a read from before the suspension does not bring the old state back", async () => {
  const { user, queryClient } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  const answer = hold();
  apiServer.use(
    http.get(`*/api/platform/tenants/${draftShops.active}`, async () => {
      await answer.released;
      return ok(shopDetail({ id: draftShops.active }));
    }),
  );
  void queryClient.invalidateQueries();

  await sendReason(user, "Penipuan");
  await screen.findByText("Dibekukan");
  answer.release();

  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.getByText("Dibekukan")).toBeInTheDocument();
});

test("a person who is no Owner any more reads that the role changed", async () => {
  const { user } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  apiServer.use(http.post("*/suspend", () => fail(403, "E-110011")));

  await sendReason(user, "Penipuan");

  await dialog().findByText(
    "Peranmu baru saja berubah. Muat ulang halaman ini.",
  );
});

test("a reason that is too long is refused before it is sent", async () => {
  const { user } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");

  await sendReason(user, "a".repeat(201));

  expect(reasonField()).toHaveAccessibleDescription(
    "Tulis alasan paling panjang 200 karakter.",
  );
});

test("a suspension that did not arrive says so and keeps the reason", async () => {
  const { user } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  apiServer.use(http.post("*/suspend", () => HttpResponse.error()));

  await sendReason(user, "Penipuan");

  await dialog().findByText(
    "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  );
  expect(reasonField()).toHaveValue("Penipuan");
});

test("a lost answer is not looked up in a read from before the suspension", async () => {
  const { user, queryClient } = openShop("Maya Kartika");
  await openFromMenu(user, "Bekukan toko");
  const answer = hold();
  let isSuspended = false;
  apiServer.use(
    http.get(`*/api/platform/tenants/${draftShops.active}`, async () => {
      const now = shopDetail({
        id: draftShops.active,
        suspension: isSuspended ? { ...suspension, reason: "Penipuan" } : null,
      });
      if (!isSuspended) await answer.released;
      return ok(now);
    }),
    http.post("*/suspend", () => {
      isSuspended = true;
      setTimeout(answer.release, 50);
      return HttpResponse.error();
    }),
  );
  void queryClient.invalidateQueries();

  await sendReason(user, "Penipuan");

  expect(await screen.findByText("Dibekukan")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a lost end of a suspension counts when the shop then names none", async () => {
  const { user } = openShop("Maya Kartika");
  answerShop({ suspension });
  await openFromMenu(user, "Aktifkan lagi");
  apiServer.use(
    http.post("*/unsuspend", () => {
      // JSON leaves the field out.
      answerShop({ suspension: undefined });
      return HttpResponse.error();
    }),
  );

  await sendReason(user, "Selesai");

  expect(await screen.findByText(/tidak dibekukan lagi$/)).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each([
  {
    suspension: null,
    item: "Bekukan toko",
    lists: ["Kasir", "Data", "Tagihan"],
  },
  {
    suspension,
    item: "Aktifkan lagi",
    lists: ["Status", "Kasir", "Tagihan"],
  },
])(
  "$item works for a shop in a state of a later API",
  async ({ suspension: current, item, lists }) => {
    const { user } = openShop("Maya Kartika");
    const { subscription } = shopDetail();
    answerShop({
      suspension: current,
      subscription: {
        ...subscription,
        status: {
          ...subscription.status,
          state: "paused" as typeof subscription.status.state,
        },
      },
    });

    await openFromMenu(user, item);

    expect(effects().map(([name]) => name)).toEqual(lists);
  },
);
