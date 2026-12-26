import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import type {
  PlatformInvoice,
  PlatformPermission,
} from "../../lib/api/generated/model/index.valibot.ts";
import { apiServer, ok } from "../../testing/api-server.ts";
import { invoice, paidInvoice } from "../../testing/invoices.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shop, shopDetail } from "../../testing/shops.ts";

type Page = {
  invoices?: PlatformInvoice[];
  total?: number;
  permissions?: PlatformPermission[];
};

/** At noon on 24 December in WIB. */
function openPage(
  url: string,
  {
    invoices = [],
    total = invoices.length,
    permissions = ["invoices.view", "invoices.mark-paid"],
  }: Page = {},
) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  const asked: Record<string, string>[] = [];
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      ok(session({ permissions })),
    ),
    http.get("/api/platform/tenants/:id", () => ok(shopDetail())),
    http.get("/api/platform/invoices", ({ request }) => {
      asked.push(Object.fromEntries(new URL(request.url).searchParams));
      return ok(invoices, { total });
    }),
  );
  return { asked, ...renderApp(url) };
}

/** The cells of each row, as a person reads them. */
async function readRows() {
  await screen.findAllByRole("rowheader");
  const [, ...rows] = screen.getAllByRole("row");
  return rows.map((row) =>
    [...row.children].map((cell) => cell.textContent.replaceAll(/\s/g, " ")),
  );
}

const markPaid = { name: /^Tandai lunas/ };
const stopped: PlatformInvoice["tenant"] = {
  id: shop().id,
  name: "Minimarket Berkah",
  subscriptionStatus: {
    state: "read_only",
    sellingAllowed: false,
    stateEndsAt: null,
    changedAt: "2026-12-03T17:30:00.000Z",
    suspendedAt: null,
  },
};

test("a suspended shop reads as suspended, whatever its dates say", async () => {
  openPage("/invoices", {
    invoices: [
      invoice({
        tenant: {
          ...stopped,
          subscriptionStatus: {
            ...stopped.subscriptionStatus,
            suspendedAt: "2026-12-24T03:00:00.000Z",
          },
        },
      }),
    ],
  });

  expect(await screen.findByText("Dibekukan")).toBeInTheDocument();
  expect(screen.queryByText("Tidak aktif")).not.toBeInTheDocument();
});

test("the open invoices come first, the earliest due date on top", async () => {
  const { asked } = openPage("/invoices", {
    invoices: [
      invoice({
        id: crypto.randomUUID(),
        number: "INV-100089",
        tenant: stopped,
        buyerName: stopped.name,
        billingInterval: "yearly",
        // From 01:00 on 27 November in WIB, the hour of the sign-up.
        periodStart: "2026-11-26T18:00:00.000Z",
        periodEnd: "2027-11-26T18:00:00.000Z",
        dueAt: "2026-11-26T18:00:00.000Z",
        issuedAt: "2026-11-12T18:00:00.000Z",
        total: 1990000,
      }),
      invoice(),
    ],
  });

  expect(await readRows()).toEqual([
    [
      "INV-100089Terbit 13 Nov 2026",
      "Minimarket BerkahTahunan · 27 Nov 2026–26 Nov 2027",
      "Tidak aktif",
      "27 Nov 2026Lewat 27 hari",
      "Rp 1.990.000",
      "Tandai lunas INV-100089",
    ],
    [
      "INV-100112Terbit 17 Des 2026",
      "Kopi SenjaBulanan · 1–31 Jan 2027",
      "Aktif",
      "31 Des 20267 hari lagi",
      "Rp 873.032",
      "Tandai lunas INV-100112",
    ],
  ]);
  expect(asked).toEqual([
    { status: "open", search: "", page: "1", pageSize: "50", sort: "dueAt" },
  ]);
});

test("a shop that was renamed also shows the name on its invoice", async () => {
  openPage("/invoices", {
    invoices: [invoice({ buyerName: "Warung Senja" })],
  });

  const [row] = await readRows();
  expect(row?.[1]).toBe(
    "Kopi SenjaDi tagihan: Warung SenjaBulanan · 1–31 Jan 2027",
  );
});

test("the paid invoices show when the money came and its reference", async () => {
  const { asked } = openPage("/invoices?status=paid", {
    invoices: [paidInvoice(), paidInvoice({ id: "1", paymentReference: null })],
  });

  expect(await readRows()).toEqual([
    [
      "INV-100112Terbit 17 Des 2026",
      "Kopi SenjaBulanan · 1–31 Jan 2027",
      "23 Des 2026BCA 2312 0450",
      "31 Des 2026",
      "Rp 873.032",
    ],
    expect.arrayContaining(["23 Des 2026Tanpa referensi"]),
  ]);
  expect(asked).toMatchObject([{ status: "paid", sort: "-paidAt" }]);
});

test("the paid invoices can start with the oldest payment, which another tab forgets", async () => {
  const { asked, user } = openPage("/invoices?status=paid&page=2", {
    invoices: [paidInvoice()],
    total: 58,
    permissions: ["invoices.view"],
  });
  await readRows();

  await user.click(screen.getByRole("button", { name: /Urutan tagihan/ }));
  await user.click(screen.getByRole("option", { name: "Pembayaran terlama" }));

  await waitFor(() =>
    expect(asked.at(-1)).toMatchObject({ page: "1", sort: "paidAt" }),
  );
  expect(
    screen.getByText("Tagihan semua toko, yang paling dulu dibayar di atas."),
  ).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Semua" }));
  await waitFor(() => expect(asked.at(-1)).toMatchObject({ sort: "-dueAt" }));
  expect(
    screen.queryByRole("button", { name: /Urutan tagihan/ }),
  ).not.toBeInTheDocument();
});

test("a payment in another year than the due date shows its year", async () => {
  openPage("/invoices?status=all", {
    invoices: [
      paidInvoice({ paidAt: "2027-12-31T16:00:00.000Z" }),
      // Already 1 January 2027 in WIB, where the due date is 31 December.
      paidInvoice({ id: "1", paidAt: "2026-12-31T17:00:00.000Z" }),
      paidInvoice({ id: "2" }),
    ],
  });

  const rows = await readRows();
  expect(rows.map((cells) => cells[3])).toEqual([
    "31 Des 2026Dibayar 31 Des 2027",
    "31 Des 2026Dibayar 1 Jan 2027",
    "31 Des 2026Dibayar 23 Des",
  ]);
});

test.each(["/invoices?status=all", `/shops/${shop().id}`])(
  "an invoice with a status that a newer API adds cannot be paid on %s",
  async (url) => {
    openPage(url, {
      invoices: [invoice({ status: "cancelled" as PlatformInvoice["status"] })],
    });

    const [row] = await readRows();
    expect(row.at(-1)).toBe("Tidak dikenal");
    expect(row).toContain("31 Des 2026");
    expect(screen.queryByRole("button", markPaid)).not.toBeInTheDocument();
  },
);

test("another tab keeps the search and starts at its first page", async () => {
  const { asked, user } = openPage("/invoices?search=senja&page=2", {
    invoices: [invoice()],
    total: 58,
  });
  await readRows();
  const tabs = within(screen.getByRole("navigation", { name: /^Status/ }));

  await user.click(tabs.getByRole("link", { name: "Semua" }));

  await waitFor(() => expect(asked).toHaveLength(2));
  // Without a status the API lists both.
  expect(asked[1]).toEqual({
    search: "senja",
    page: "1",
    pageSize: "50",
    sort: "-dueAt",
  });
  expect(tabs.getByRole("link", { current: "page" })).toHaveTextContent(
    "Semua",
  );
});

test("a search that finds nothing does not say that everything is paid", async () => {
  openPage("/invoices?search=kedai");

  expect(
    await screen.findByText(
      "Tidak ada tagihan belum dibayar yang cocok dengan “kedai”.",
    ),
  ).toBeInTheDocument();
  expect(screen.queryByText(/sudah lunas/)).not.toBeInTheDocument();
});

test.each(["/invoices", "/invoices?status=all", `/shops/${shop().id}`])(
  "a role that only reads has no button on %s",
  async (url) => {
    openPage(url, {
      invoices: [invoice(), paidInvoice({ id: "1", number: "INV-100091" })],
      permissions: ["invoices.view"],
    });

    expect(await screen.findByText("INV-100112")).toBeInTheDocument();
    expect(screen.queryByRole("button", markPaid)).not.toBeInTheDocument();
  },
);

test("a role without the invoices sees a shop without them", async () => {
  const { asked } = openPage(`/shops/${shop().id}`, { permissions: [] });
  await screen.findByRole("region", { name: "Langganan" });

  expect(
    screen.queryByRole("heading", { name: "Tagihan" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Tagihan" }),
  ).not.toBeInTheDocument();
  expect(asked).toEqual([]);
});

test("the page of a shop lists its invoices, the newest first", async () => {
  const { asked } = openPage(`/shops/${shop().id}`, {
    invoices: [invoice(), paidInvoice({ id: "1", number: "INV-100091" })],
  });

  expect(await readRows()).toEqual([
    [
      "INV-100112Terbit 17 Des 2026",
      "1–31 Jan 2027",
      "31 Des 20267 hari lagi",
      "Rp 873.032",
      "Tandai lunas INV-100112",
    ],
    [
      "INV-100091Terbit 17 Des 2026",
      "1–31 Jan 2027",
      "31 Des 2026Dibayar 23 Des",
      "Rp 873.032",
      "Lunas",
    ],
  ]);
  expect(asked).toEqual([
    { tenantId: shop().id, pageSize: "200", sort: "-dueAt" },
  ]);
});
