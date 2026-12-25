import { render, screen, within } from "@testing-library/react";
import { http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import type {
  PlatformTenantDetail,
  Subscription,
} from "../../lib/api/generated/model/index.valibot.ts";
import { createQueryClient } from "../../lib/query-client.ts";
import { Providers } from "../../providers.tsx";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shopDetail } from "../../testing/shops.ts";
import { ShopSubscription } from "./shop-subscription.tsx";

const SHOP = `/api/platform/tenants/${shopDetail().id}`;

function openShop(changes: Partial<PlatformTenantDetail> = {}) {
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      ok(session({ permissions: [] })),
    ),
    http.get(SHOP, () => ok(shopDetail(changes))),
  );
  return renderApp(`/shops/${shopDetail().id}`);
}

/** At noon on 24 December in WIB. */
function openShopWith(subscription: Partial<Subscription>) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  openShop({
    subscription: {
      ...shopDetail().subscription,
      billingInterval: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      ...subscription,
    },
  });
}

/** The card alone, because the badge beside the title knows no such state. */
function renderNewState({ sellingAllowed }: { sellingAllowed: boolean }) {
  render(
    <Providers queryClient={createQueryClient()}>
      <ShopSubscription
        subscription={{
          ...shopDetail().subscription,
          status: {
            state: "paused" as "active",
            sellingAllowed,
            stateEndsAt: null,
            changedAt,
          },
        }}
      />
    </Providers>,
  );
}

async function readSubscription() {
  const card = within(await screen.findByRole("region", { name: "Langganan" }));
  const details = card.getAllByRole("term").map((name) => [
    name.textContent,
    // The value stands beside its name.
    name.nextElementSibling?.textContent,
  ]);
  return {
    texts: card
      .getAllByRole("paragraph")
      .map((text) => text.textContent.trim()),
    details: Object.fromEntries(details) as Record<string, string>,
  };
}

const changedAt = "2026-12-03T17:30:00.000Z";
// 01:00 on 8 January in WIB.
const trialEndsAt = "2027-01-07T18:00:00.000Z";
const trial = {
  state: "trial",
  sellingAllowed: true,
  stateEndsAt: trialEndsAt,
  changedAt,
} as const;

test("a trial says when it ends", async () => {
  openShopWith({ status: trial, trialEndsAt });

  expect(await readSubscription()).toEqual({
    texts: ["Masa coba sampai 8 Jan 2027", "15 hari lagi."],
    details: {
      "Cara bayar": "Belum dipilih, ditagih bulanan",
      "Masa coba": "Selesai 8 Jan 2027",
      "Berbayar sejak": "Belum pernah bayar",
      "Outlet ditagih": "1 outlet aktif",
    },
  });
});

test("a trial that is paid already says so, so that nobody asks for the money again", async () => {
  openShopWith({
    status: trial,
    trialEndsAt,
    currentPeriodStart: trialEndsAt,
    currentPeriodEnd: "2027-02-07T18:00:00.000Z",
  });

  const { texts, details } = await readSubscription();
  // The same day as in the row of the invoice: 8 Jan to 7 Feb.
  expect(texts).toEqual([
    "Masa coba sampai 8 Jan 2027",
    "15 hari lagi. Sudah dibayar sampai 7 Feb 2027.",
  ]);
  expect(details).toHaveProperty("Berbayar mulai");
});

test.each([
  { billableOutlets: 2, next: "7 hari lagi. Tagihan berikutnya sudah terbit." },
  { billableOutlets: 0, next: "7 hari lagi." },
])(
  "a paid period of a shop with $billableOutlets outlets ends on its last day",
  async ({ billableOutlets, next }) => {
    openShopWith({
      status: {
        state: "active",
        sellingAllowed: true,
        // The first moment of January in WIB.
        stateEndsAt: "2026-12-31T17:00:00.000Z",
        changedAt,
      },
      billableOutlets,
    });

    expect((await readSubscription()).texts).toEqual([
      "Aktif sampai 31 Des 2026",
      next,
    ]);
  },
);

test("the grace says when the shop stops selling", async () => {
  openShopWith({
    status: {
      state: "grace",
      sellingAllowed: true,
      stateEndsAt: "2026-12-27T17:00:00.000Z",
      changedAt,
    },
  });

  expect((await readSubscription()).texts).toEqual([
    "Masa tenggang sampai 27 Des 2026",
    "3 hari lagi. Setelah itu kasir tidak bisa jualan sampai tagihan dibayar.",
  ]);
});

test("a shop that stopped says since when, and when its data goes", async () => {
  openShopWith({
    status: {
      state: "read_only",
      sellingAllowed: false,
      stateEndsAt: null,
      changedAt,
    },
    deletionScheduledAt: "2027-12-03T17:30:00.000Z",
  });

  const { texts, details } = await readSubscription();
  expect(texts).toEqual([
    "Tidak aktif sejak 4 Des 2026",
    "Kasir tidak bisa jualan. Laporan dan ekspor tetap bisa dibuka pemiliknya.",
  ]);
  expect(details["Data dihapus"]).toBe("4 Des 2027, kalau tetap tidak dibayar");
});

test("on the last day of a paid trial the paid period is still to come", async () => {
  openShopWith({
    // At 16:00 in WIB, four hours from now.
    status: { ...trial, stateEndsAt: "2026-12-24T09:00:00.000Z" },
    trialEndsAt: "2026-12-24T09:00:00.000Z",
    currentPeriodStart: "2026-12-24T09:00:00.000Z",
    currentPeriodEnd: "2027-01-24T09:00:00.000Z",
  });

  const { details } = await readSubscription();
  expect(details).toHaveProperty("Berbayar mulai", "24 Des 2026");
});

test.each([
  { state: "grace", stateEndsAt: "2026-12-27T17:00:00.000Z" },
  { state: "read_only", stateEndsAt: null },
] as const)(
  "a paid run that is over does not read as one that goes on ($state)",
  async ({ state, stateEndsAt }) => {
    openShopWith({
      status: {
        state,
        sellingAllowed: state === "grace",
        stateEndsAt,
        changedAt,
      },
      currentPeriodStart: "2026-10-31T17:00:00.000Z",
      currentPeriodEnd: "2026-11-30T17:00:00.000Z",
    });

    const { details } = await readSubscription();
    expect(details["Terakhir berbayar"]).toBe("1–30 Nov 2026");
    expect(details).not.toHaveProperty("Berbayar sejak");
  },
);

test("a paid run is over after its end, also in a state that a newer API adds", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-02-01T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  renderNewState({ sellingAllowed: false });

  const { details } = await readSubscription();
  expect(details["Terakhir berbayar"]).toBe("1 Nov 2026–31 Jan 2027");
});

test("an interval that a newer API adds does not break the page", async () => {
  openShopWith({ billingInterval: "quarterly" as "yearly" });

  const { details } = await readSubscription();
  expect(details["Cara bayar"]).toBe("Tidak dikenal");
});

test.each([
  { sellingAllowed: true, selling: "Kasir bisa jualan." },
  { sellingAllowed: false, selling: "Kasir tidak bisa jualan." },
])(
  "a state that a newer API adds still says: $selling",
  async ({ sellingAllowed, selling }) => {
    renderNewState({ sellingAllowed });

    expect((await readSubscription()).texts).toEqual([
      "Status tidak dikenal",
      selling,
    ]);
  },
);

test("each owner has a button that copies the right email", async () => {
  const { user } = openShop({
    owners: [
      { name: "Dewi", email: "dewi@example.com" },
      { name: "Tono", email: "tono@example.com" },
    ],
  });

  await user.click(
    await screen.findByRole("button", { name: "Salin email Tono" }),
  );

  expect(await screen.findByText("Tersalin.")).toBeInTheDocument();
  expect(await navigator.clipboard.readText()).toBe("tono@example.com");
});

test("a shop that does not exist leads back to the list", async () => {
  openShop();
  apiServer.use(http.get(SHOP, () => fail(404, "E-700011")));

  expect(
    await screen.findByRole("heading", { name: "Toko ini tidak ditemukan" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Ke daftar toko" })).toHaveAttribute(
    "href",
    "/shops",
  );
});
