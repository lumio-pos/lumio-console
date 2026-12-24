import { invoice, paidInvoice } from "../src/testing/invoices.ts";
import { logEntry } from "../src/testing/log.ts";
import { session } from "../src/testing/session.ts";
import { shop } from "../src/testing/shops.ts";
import {
  ownerRole,
  ownRecord,
  role,
  staffMember,
} from "../src/testing/staff.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

// The longest period, and somebody with a long role and a link that is over.
const longest = invoice({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8f02",
  billingInterval: "yearly",
  periodStart: "2026-12-26T18:00:00.000Z",
  periodEnd: "2027-12-26T18:00:00.000Z",
  total: 123_456_789,
});
const invited = staffMember({
  role: role({ name: "Dukungan pelanggan" }),
  hasAccess: false,
  setupLinkExpiresAt: "2026-12-28T13:28:00.000Z",
});

test("no table cuts off a column or a text in a window 1280 wide", async ({
  page,
  api,
}) => {
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformTenants", ok([shop()]));
  api.answer("listPlatformInvoices", ok([longest, paidInvoice()]));
  api.answer("listPlatformStaff", ok([ownRecord(), invited]));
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
    await page.evaluate(() => document.fonts.ready);
    expect(
      await scroller.evaluate((table) =>
        [table, ...table.querySelectorAll("th, td, td div")]
          // What only a screen reader gets is 1 wide.
          .filter(
            ({ scrollWidth, clientWidth }) =>
              clientWidth > 1 && scrollWidth > clientWidth,
          )
          .map(({ textContent }) => textContent),
      ),
      `cut off on ${path}`,
    ).toEqual([]);
  }
});
