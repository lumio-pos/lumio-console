import { invoice, paidInvoice } from "../src/testing/invoices.ts";
import { logEntry } from "../src/testing/log.ts";
import { session } from "../src/testing/session.ts";
import { shop } from "../src/testing/shops.ts";
import { ownerRole, ownRecord, role } from "../src/testing/staff.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

test("every table shows all its columns in a window 1280 wide", async ({
  page,
  api,
}) => {
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformTenants", ok([shop()]));
  api.answer("listPlatformInvoices", ok([invoice(), paidInvoice()]));
  api.answer("listPlatformStaff", ok([ownRecord()]));
  api.answer("listPlatformRoles", ok([role(), ownerRole]));
  api.answer("listPlatformAuditActors", ok([]));
  api.answer("listPlatformAuditEntries", ok([logEntry()], { hasMore: false }));
  // Without the 16 that a scrollbar takes on Windows.
  await page.setViewportSize({ width: 1264, height: 700 });

  for (const path of [
    "/shops",
    "/invoices",
    "/invoices?status=paid",
    "/invoices?status=all",
    "/staff",
    "/roles",
    "/log",
  ]) {
    await page.goto(path);
    const scroller = page
      .getByRole("region")
      .filter({ has: page.getByRole("table") });
    await expect(scroller.getByRole("row").nth(1)).toBeVisible();
    expect(
      await scroller.evaluate(
        ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
      ),
      `pixels to scroll sideways on ${path}`,
    ).toBe(0);
  }
});
