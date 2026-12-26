import { logEntry } from "../src/testing/log.ts";
import { session } from "../src/testing/session.ts";
import { shop, shopDetail } from "../src/testing/shops.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

const payment = (number: string, reference: string) =>
  logEntry({
    action: "invoice.mark_paid",
    tenantId: shop().id,
    tenantName: shop().name,
    invoiceNumber: number,
    details: { total: 199000, paidOn: "2026-12-12", reference },
  });
// Longer than the column, without a place to break.
const reference = "TRF".repeat(21);

for (const width of [1280, 320]) {
  test(`leads from a shop to its log and back, ${width} wide`, async ({
    page,
    api,
    checkPage,
  }) => {
    api.answer("getPlatformSession", ok(session()));
    api.answer("getPlatformTenant", ok(shopDetail()));
    api.answer("listPlatformTenants", ok([shop()]));
    api.answer("listPlatformInvoices", ok([]));
    api.answer("listPlatformAuditActors", ok([]));
    api.answer("listPlatformAuditEntries", [
      ok([payment("INV-100105", reference)], {
        hasMore: true,
        nextCursor: "older",
      }),
      ok([payment("INV-100101", "TRF-0001")], { hasMore: false }),
    ]);
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/shops/${shop().id}`);

    await page
      .getByRole("main")
      .getByRole("link", { name: "Riwayat aktivitas" })
      .click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Riwayat aktivitas" }),
    ).toBeFocused();
    await expect(page).toHaveURL(`/log?tenantId=${shop().id}`);
    await expect(page.getByRole("button", { name: /Toko$/ })).toContainText(
      shop().name,
    );

    const more = page.getByRole("button", { name: "Muat lebih banyak" });
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("rowheader", { name: /INV-100101/ }),
    ).toBeVisible();
    await expect(more).toBeHidden();
    await expect(
      page.getByRole("region", { name: "Riwayat aktivitas" }),
    ).toBeFocused();
    await checkPage();

    await page.goBack();
    await expect(
      page.getByRole("heading", { level: 1, name: shop().name }),
    ).toBeVisible();
  });
}

for (const width of [1280, 320]) {
  test(`picks two days with the keyboard alone, ${width} wide`, async ({
    page,
    api,
    checkPage,
    tab,
  }) => {
    await page.clock.setFixedTime("2026-12-24T07:15:00Z");
    api.answer("getPlatformSession", ok(session()));
    api.answer("listPlatformAuditActors", ok([]));
    api.answer("listPlatformAuditEntries", ok([payment("INV-1", "TRF-1")]));
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/log");

    const filter = page.getByRole("button", { name: /Tanggal$/ });
    await filter.focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("option", { name: "Semua tanggal" }),
    ).toBeFocused();
    await checkPage();
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");

    const first = page.getByRole("button", { name: /^Dari tanggal/ });
    await expect(first).toBeFocused();
    await checkPage();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /^Hari ini/ })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(first).toBeFocused();
    await expect(first).toContainText("17 Des 2026");
    await page.keyboard.press(tab);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: /^Hari ini/ })).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press(tab);
    await page.keyboard.press(tab);
    const read = page.waitForRequest(/audit-entries/);
    await page.keyboard.press("Enter");

    const { searchParams } = new URL((await read).url());
    expect(searchParams.get("from")).toBe("2026-12-16T17:00:00.000Z");
    expect(searchParams.get("to")).toBe("2026-12-24T17:00:00.000Z");
    await expect(page).toHaveURL("/log?date=2026-12-17..2026-12-24");
    await expect(filter).toBeFocused();
    await expect(filter).toContainText("17–24 Des 2026");
    await checkPage();
  });
}
