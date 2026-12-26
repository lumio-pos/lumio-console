import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { getResponse, http, HttpResponse } from "msw";
import { expect, onTestFinished, test } from "vitest";
import { SHOP_ID } from "../../../draft/support.handlers.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { SALES_PATH, startSupport } from "../../testing/support.ts";

/** The clock on the page ticks once in a real second, later on a busy computer. */
const TICK = 10_000;

type PlatformSaleListAnswer = { result: object[] };

const FAILURES = `/api/platform/tenants/${SHOP_ID}/support-access/failed-operations`;
const SALES = `/api/platform/tenants/${SHOP_ID}/support-access/sales`;

function openSales(path = SALES_PATH) {
  const draft = startSupport();
  draft.allow();
  return { draft, ...draft.open(path) };
}

const receipt = (name: string) => screen.findByRole("button", { name });
const receipts = () =>
  screen
    .getAllByRole("button", { name: /^[A-Z]{3}-A-\d{6}$/ })
    .map((button) => button.textContent);

// "Rp 62.000" does not break between its two parts.
const textOf = (element: Element | null) =>
  element?.textContent.replaceAll("\u00a0", " ") ?? "";

async function readDetails() {
  const drawer = within(await screen.findByRole("dialog"));
  await drawer.findByText("PIN kasir");
  return Object.fromEntries(
    drawer
      .getAllByRole("term")
      .map((name) => [textOf(name), textOf(name.nextElementSibling)]),
  ) as Record<string, string>;
}

test("lists the sales of today and says that the shop sees it", async () => {
  const { draft } = openSales();

  await receipt("SDR-A-000418");
  expect(receipts()).toEqual([
    "SDR-A-000418",
    "BTR-A-000211",
    "SDR-A-000417",
    "SDR-A-000416",
    "BTR-A-000210",
  ]);
  const row = screen.getByRole("row", { name: /SDR-A-000416/ });
  expect(within(row).getAllByRole("cell").map(textOf)).toEqual([
    "SudirmanKasir A",
    "Sari Dewi",
    "Tunai",
    "Rp 36.000",
    "Refund sebagian",
  ]);
  expect(
    screen.getByText(
      "Hanya baca. Pemilik toko melihat setiap halaman yang kamu buka.",
    ),
  ).toBeVisible();
  expect(draft.reads()).toEqual(["support_access.list_sales"]);
});

test("a sale is read, and logged, only when somebody opens it", async () => {
  const { draft, user } = openSales();
  const button = await receipt("SDR-A-000418");

  await user.hover(button);
  button.focus();
  expect(draft.reads()).toEqual(["support_access.list_sales"]);

  await user.click(button);
  expect(await readDetails()).toEqual({
    "2 × Es Kopi Susu Gula Aren": "Rp 44.000",
    "1 × Americano": "Rp 18.000",
    Total: "Rp 62.000",
    Pembayaran: "Tunai Rp 100.000, kembali Rp 38.000",
    Kasir: "Sari Dewi",
    "PIN kasir": "Disembunyikan",
    "Masuk server": "Hari ini, 14.22",
  });
  await user.click(screen.getByRole("button", { name: "Tutup" }));
  await user.click(await receipt("SDR-A-000418"));
  await readDetails();

  // Opened twice is read twice, and nothing else was read.
  expect(draft.reads()).toEqual([
    "support_access.list_sales",
    "support_access.open_sale",
    "support_access.open_sale",
  ]);
});

test("a refund is named in the sale", async () => {
  const { user } = openSales();
  await user.click(await receipt("SDR-A-000416"));

  expect(await readDetails()).toMatchObject({
    "Sudah direfund": "Rp 18.000",
  });
});

test("the outlet and the days are in the address and in the request", async () => {
  const { draft, user, router } = openSales();
  await receipt("SDR-A-000418");

  await user.click(screen.getByRole("button", { name: /Outlet$/ }));
  await user.click(await screen.findByRole("option", { name: "Bintaro" }));
  await user.click(screen.getByRole("button", { name: /Tanggal$/ }));
  await user.click(await screen.findByRole("option", { name: "Kemarin" }));

  await receipt("BTR-A-000209");
  expect(router.state.location.search).toMatchObject({ period: "yesterday" });
  expect(draft.log[0]?.details).toEqual({
    outletName: "Bintaro",
    businessDateFrom: "2026-12-23",
    businessDateTo: "2026-12-23",
  });
});

test("more sales come on request, and a page after the first is no new entry", async () => {
  const { draft, user } = openSales(`${SALES_PATH}?period=month`);
  await receipt("SDR-A-000418");
  expect(receipts()).toHaveLength(50);

  await user.click(screen.getByRole("button", { name: /Muat/ }));

  await screen.findByRole("button", { name: "SDR-A-000356" });
  expect(receipts()).toHaveLength(65);
  expect(draft.reads()).toEqual(["support_access.list_sales"]);
});

test("days without a sale say so", async () => {
  const draft = startSupport();
  draft.allow();
  const { user } = draft.open(SALES_PATH);
  await receipt("SDR-A-000418");
  await user.click(screen.getByRole("button", { name: /Outlet$/ }));
  await user.click(await screen.findByRole("option", { name: "Tebet" }));

  expect(await screen.findByText("Tidak ada penjualan")).toBeVisible();
});

test("a failed operation says what to tell the shop, and what was wrong", async () => {
  const { draft, user } = openSales(`${SALES_PATH}?view=failed`);

  await user.click(
    await screen.findByRole("button", {
      name: "Lihat isi E-200003, 20 Des 2026, 21.08",
    }),
  );

  expect(await readDetails()).toEqual({
    Jenis: "Penjualan",
    Total: "Rp 48.000",
    Pembayaran: "Tunai Rp 50.000, kembali Rp 2.000",
    Kasir: "Dewi Lestari",
    "PIN kasir": "Disembunyikan",
    "Yang salah": "Jumlah barang di baris pertama",
  });
  expect(screen.getByText("Penjualan ini belum masuk laporan")).toBeVisible();
  expect(draft.reads()).toEqual([
    "support_access.list_failed_operations",
    "support_access.open_failed_operation",
  ]);
});

test("an operation of an unknown type shows its type, and only what is known", async () => {
  const { user } = openSales(`${SALES_PATH}?view=failed`);

  await user.click(
    await screen.findByRole("button", { name: /^Lihat isi E-200002/ }),
  );

  expect(await readDetails()).toEqual({
    Jenis: "sale.hold",
    "PIN kasir": "Disembunyikan",
  });
  expect(screen.getByText("Operasi ini belum masuk laporan")).toBeVisible();
});

test("the next read after the shop ended the access replaces the page", async () => {
  const { draft, user } = openSales();
  const button = await receipt("SDR-A-000418");
  draft.passMinutes(202);
  draft.end();

  await user.click(button);

  const notice = await screen.findByRole("alert");
  expect(notice).toHaveTextContent("Akses sudah berakhir");
  expect(notice).toHaveTextContent(
    "Kopi Senja mengakhirinya hari ini, 18.02. Yang sudah kamu buka tetap tercatat.",
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByText("SDR-A-000418")).toBeNull();
  expect(draft.reads()).toEqual(["support_access.list_sales"]);
});

test("a refused read closes the sales, also when the state of the access fails to come", async () => {
  const { draft, user } = openSales();
  const button = await receipt("SDR-A-000418");
  draft.end();
  apiServer.use(
    http.get(`/api/platform/tenants/${SHOP_ID}/support-access`, () =>
      fail(400, "E-100011"),
    ),
  );

  await user.click(button);

  expect(
    await screen.findByText("Penjualan toko ini belum bisa dibuka"),
  ).toBeVisible();
  expect(screen.queryByText("SDR-A-000418")).toBeNull();
});

test("a read that failed is not tried again by itself, because the API may have logged it", async () => {
  const draft = startSupport();
  draft.allow();
  let isDown = true;
  let asked = 0;
  apiServer.use(
    http.get(SALES, () => {
      asked += 1;
      return isDown ? fail(503, "E-100004") : undefined;
    }),
  );
  draft.open(SALES_PATH);
  await screen.findByText("Daftar penjualan belum bisa dibuka");
  expect(asked).toBe(1);
  isDown = false;

  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
  onTestFinished(() => focusManager.setFocused(undefined));
  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(asked).toBe(1);
});

test(
  "the sales close after 24 hours also without a connection",
  { timeout: 3 * TICK },
  async () => {
    const { draft } = openSales();
    await receipt("SDR-A-000418");
    apiServer.use(
      http.get(`/api/platform/tenants/${SHOP_ID}/support-access`, () =>
        fail(400, "E-100011"),
      ),
    );

    draft.passMinutes(24 * 60 + 1);

    expect(
      await screen.findByText(
        "Penjualan toko ini belum bisa dibuka",
        {},
        { timeout: TICK },
      ),
    ).toBeVisible();
    expect(screen.queryByText("SDR-A-000418")).toBeNull();
  },
);

test("a period up to today has no last day, for the outlets that are ahead of WIB", async () => {
  const days: (string | null)[][] = [];
  const draft = startSupport();
  draft.allow();
  apiServer.use(
    http.get(SALES, ({ request }) => {
      const params = new URL(request.url).searchParams;
      days.push([params.get("businessDateFrom"), params.get("businessDateTo")]);
    }),
  );
  draft.open(`${SALES_PATH}?period=week`);
  await receipt("SDR-A-000418");

  expect(days).toEqual([["2026-12-18", null]]);
});

test("an operation that the server holds in another version is not called missing", async () => {
  const { user } = openSales(`${SALES_PATH}?view=failed`);
  apiServer.use(
    http.get(`${FAILURES}/:id`, () =>
      ok({
        id: "0196a3f0-7b3c-7d2e-9c1a-000000000601",
        deviceId: "0196a3f0-7b3c-7d2e-9c1a-000000000122",
        deviceName: "Kasir A",
        outletId: "0196a3f0-7b3c-7d2e-9c1a-000000000112",
        outletName: "Kemang",
        failedAt: "2026-12-20T14:08:00.000Z",
        errorCode: "E-200004",
        type: "sale.create",
        totalAmount: 48_000,
        tenders: [],
        changeAmount: 0,
        staffName: "Dewi Lestari",
        problemField: null,
      }),
    ),
  );
  await user.click(
    await screen.findByRole("button", { name: /^Lihat isi.*21\.08/ }),
  );

  expect(
    await screen.findByText("Server sudah punya versi lain"),
  ).toBeVisible();
  expect(screen.queryByText("Penjualan ini belum masuk laporan")).toBeNull();
});

test(
  "after 24 hours the page is replaced without a press",
  { timeout: 3 * TICK },
  async () => {
    const { draft } = openSales();
    await receipt("SDR-A-000418");

    draft.passMinutes(24 * 60 + 1);

    expect(
      await screen.findByText(
        "Waktu 24 jam habis hari ini, 14.40. Yang sudah kamu buka tetap tercatat.",
        {},
        { timeout: TICK },
      ),
    ).toBeVisible();
    expect(screen.queryByText("SDR-A-000418")).toBeNull();
  },
);

test("without a running access nothing is read", async () => {
  const draft = startSupport();
  draft.ask();
  draft.open(SALES_PATH);

  expect(await screen.findByText("Penjualan toko ini tertutup")).toBeVisible();
  expect(draft.reads()).toEqual([]);
});

test("a role without the permission gets no page and asks for nothing", async () => {
  startSupport();
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      ok(session({ permissions: ["tills.view"] })),
    ),
    http.get(SALES, () => {
      throw new Error("nobody may ask for this");
    }),
  );
  renderApp(SALES_PATH);

  expect(
    await screen.findByRole("heading", { name: "Penjualan toko" }),
  ).toBeVisible();
  expect(screen.queryByText("Penjualan Kopi Senja")).toBeNull();
});

test("another outlet after midnight is asked for with the days of now", async () => {
  const { draft, user } = openSales();
  await receipt("SDR-A-000418");
  // 00.10 on 25 December in WIB.
  draft.passMinutes(9 * 60 + 30);

  await user.click(screen.getByRole("button", { name: /Outlet$/ }));
  await user.click(await screen.findByRole("option", { name: "Bintaro" }));

  await waitFor(() => expect(draft.reads()).toHaveLength(2));
  expect(draft.log[0]?.details).toMatchObject({
    outletName: "Bintaro",
    businessDateFrom: "2026-12-25",
  });
});

test("a payment and a status of a later API do not break the page", async () => {
  const draft = startSupport();
  draft.allow();
  apiServer.use(
    http.get(SALES, async ({ request }) => {
      const response = await getResponse(draft.allHandlers, request.clone());
      const body = (await response?.json()) as PlatformSaleListAnswer;
      const [first, ...others] = body.result;
      return HttpResponse.json({
        ...body,
        result: [
          {
            ...first,
            status: "disputed",
            tenders: [{ kind: "e_wallet", name: "GoPay", amount: 62_000 }],
          },
          ...others,
        ],
      });
    }),
  );
  draft.open(SALES_PATH);

  await receipt("SDR-A-000418");
  const row = screen.getByRole("row", { name: /SDR-A-000418/ });
  expect(within(row).getByText("GoPay")).toBeVisible();
  expect(within(row).getByText("Status tidak dikenal")).toBeVisible();
});

test("a failed operation names its till, also when one outlet is chosen", async () => {
  const draft = startSupport();
  draft.allow();
  const { user } = draft.open(`${SALES_PATH}?view=failed`);
  await screen.findAllByRole("button", { name: /^Lihat isi/ });
  await user.click(screen.getByRole("button", { name: /Outlet$/ }));
  await user.click(await screen.findByRole("option", { name: "Kemang" }));

  expect(await screen.findAllByText(/ · Kemang · Kasir A$/)).toHaveLength(3);
});

test("the sales of a shop that is gone say so", async () => {
  startSupport();
  apiServer.use(
    http.get(`/api/platform/tenants/${SHOP_ID}`, () => fail(404, "E-700011")),
  );
  renderApp(SALES_PATH);

  expect(
    await screen.findByRole("heading", { name: "Toko ini tidak ditemukan" }),
  ).toBeVisible();
});
