import { invoice, paidInvoice } from "../src/testing/invoices.ts";
import { session } from "../src/testing/session.ts";
import { shop, shopDetail } from "../src/testing/shops.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

test.beforeEach(({ api }) => {
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformTenants", ok([shop()]));
  api.answer("getPlatformTenant", ok(shopDetail()));
  api.answer("listPlatformInvoices", ok([invoice()]));
});

test("a click anywhere on a row opens the shop, and Back keeps the search", async ({
  page,
  checkPage,
}) => {
  await page.goto("/shops");
  await page
    .getByRole("searchbox", { name: "Cari nama toko atau nomor tagihan" })
    .fill("senja");
  await expect(page).toHaveURL("/shops?search=senja");
  await checkPage();

  // On the row itself and not on the link in it, whose area covers the row.
  const row = await page.getByRole("row", { name: "Kopi Senja" }).boundingBox();
  if (!row) throw new Error("the row is not visible");
  await page.mouse.click(row.x + row.width - 8, row.y + 8);

  const heading = page.getByRole("heading", { name: "Kopi Senja", level: 1 });
  await expect(heading).toBeFocused();
  await checkPage();

  await page.goBack();
  await expect(page).toHaveURL("/shops?search=senja");
  await expect(page.getByRole("searchbox")).toHaveValue("senja");
});

test("a button in a row does its own work and does not open the shop", async ({
  page,
  api,
}) => {
  api.answer("getPlatformInvoice", ok(invoice()));
  await page.goto("/invoices");

  await page.getByRole("button", { name: /^Tandai lunas/ }).click();

  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveURL("/invoices");
});

test("a window 1280 wide leaves room for the name of a shop", async ({
  page,
  api,
}) => {
  const name = "Bakso Pak Kumis Cabang Samarinda Ulu";
  api.answer("listPlatformTenants", ok([shop({ name })]));
  // Without the 16 that a scrollbar takes on Windows.
  await page.setViewportSize({ width: 1264, height: 800 });
  await page.goto("/shops");

  const cell = page.getByRole("rowheader", { name });
  await expect(cell).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await cell.evaluate(
      ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
    ),
    "pixels of the name that are cut off",
  ).toBe(0);
});

// The longest that the API takes for each, without a place to break.
const long = {
  shop: "KopiSenja".repeat(12).slice(0, 100),
  owner: "Kusumowardhani".repeat(8).slice(0, 100),
  email: `${"kusumo".repeat(10)}@${"example".repeat(8)}.com`,
  outlet: "CabangSamarinda".repeat(7).slice(0, 100),
  reference: "BCA2312".repeat(10).slice(0, 64),
};
for (const width of [1440, 320]) {
  test(`fits long names and amounts in a window ${width} wide`, async ({
    page,
    api,
    checkPage,
  }) => {
    const paid = paidInvoice({
      tenant: { ...invoice().tenant, name: long.shop },
      paymentReference: long.reference,
      total: 1_234_567_890,
    });
    api.answer("listPlatformTenants", ok([shop({ name: long.shop })]));
    api.answer("listPlatformInvoices", ok([paid]));
    api.answer("getPlatformInvoice", ok(paid));
    api.answer(
      "getPlatformTenant",
      ok(
        shopDetail({
          name: long.shop,
          owners: [{ name: long.owner, email: long.email }],
          outlets: [{ id: shop().id, name: long.outlet, isActive: false }],
        }),
      ),
    );
    await page.setViewportSize({ width, height: 800 });

    for (const path of [
      "/shops",
      `/shops/${shop().id}`,
      "/invoices?status=paid",
      "/invoices?status=all",
    ]) {
      await page.goto(path);
      await expect(
        page
          .getByText(/^Rp|^Aktif$/)
          .filter({ visible: true })
          .first(),
      ).toBeVisible();
      await checkPage();
    }
  });
}
