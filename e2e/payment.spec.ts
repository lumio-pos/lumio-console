import type { Locator } from "@playwright/test";
import { invoice, paidInvoice } from "../src/testing/invoices.ts";
import { session } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import { expect, test } from "./test.ts";

test.beforeEach(async ({ page, api }) => {
  await page.clock.setFixedTime("2026-12-24T05:00:00Z");
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformInvoices", ok([invoice()]));
  api.answer("getPlatformInvoice", ok(invoice()));
});

test("marks an invoice paid with the keyboard alone, after a date that was refused", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  await page.goto("/invoices");
  const open = page.getByRole("button", { name: "Tandai lunas INV-100112" });
  await open.focus();
  await checkPage();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Tandai INV-100112 lunas?" });
  const date = dialog.getByRole("button", { name: /^Tanggal transfer/ });
  await expect(date).toBeFocused();
  await checkPage();

  // The calendar opens on today. Three weeks up and three days back is
  // 30 November.
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Hari ini, Kamis, 24 Desember 2026" }),
  ).toBeFocused();
  await checkPage();
  for (const key of ["ArrowUp", "ArrowLeft"]) {
    for (let press = 0; press < 3; press++) await page.keyboard.press(key);
  }
  await page.keyboard.press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toHaveText("30 Nov 2026");

  await page.keyboard.press(tab);
  await page.keyboard.type("BCA 2312 0450");
  api.answer("markPlatformInvoicePaid", [fail(400, "E-700016")]);
  await page.keyboard.press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toHaveAccessibleDescription(
    "Tanggal ini sebelum tagihan terbit, 17 Des 2026.",
  );
  await checkPage();

  await page.keyboard.press("Enter");
  for (let press = 0; press < 3; press++) {
    await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toHaveText("21 Des 2026");
  api.answer("markPlatformInvoicePaid", [ok(paidInvoice())]);
  api.answer("listPlatformInvoices", ok([]));
  await page.keyboard.press(tab);
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("INV-100112 dari Kopi Senja sudah lunas"),
  ).toBeVisible();
  await expect(page.getByRole("main")).toBeFocused();
  await checkPage();
});

test("Back does not leave a payment that is being sent", async ({
  page,
  api,
  checkPage,
}) => {
  await page.goto("/shops");
  await page.getByRole("link", { name: "Tagihan" }).click();
  await page.getByRole("button", { name: /^Tandai lunas/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /^Tanggal transfer/ }).click();
  await page.getByRole("button", { name: /23 Desember/ }).click();
  await dialog.getByRole("textbox").fill("BCA 2312 0450");
  const answer = held(ok(paidInvoice()));
  api.answer("markPlatformInvoicePaid", [answer]);
  await dialog.getByRole("button", { name: "Tandai lunas" }).click();
  await expect(dialog.getByLabel("Memuat")).toBeVisible();

  // Until the page has heard of it, or the checks below would come too early.
  await page.evaluate(() =>
    new Promise((resolve) => {
      addEventListener("popstate", resolve, { once: true });
      history.back();
    }).then(() => {}),
  );

  await checkPage();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL("/invoices");

  answer.release();
  await expect(dialog).toBeHidden();
  await page.goBack();
  await expect(page).toHaveURL("/shops");
});

test("the dialog and its calendar fit in a narrow window", async ({
  page,
  checkPage,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/invoices");
  await page.getByRole("button", { name: /^Tandai lunas/ }).click();
  const dialog = page.getByRole("dialog");
  const date = dialog.getByRole("button", { name: /^Tanggal transfer/ });
  await date.click();

  await expect(
    page.getByRole("button", { name: /^Kamis, 31 Desember/ }),
  ).toBeInViewport({ ratio: 1 });
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(date).toBeFocused();
  await dialog.getByRole("button", { name: "Tandai lunas" }).click();
  await expect(date).toHaveAccessibleDescription("Pilih tanggal transfernya.");
  await checkPage();
});

test("the list fits in a window 1280 wide with a long name and a late payment", async ({
  page,
  api,
}) => {
  const name = "Bakso Pak Kumis Cabang Samarinda Ulu";
  const { tenant } = invoice();
  api.answer(
    "listPlatformInvoices",
    ok([invoice({ tenant: { ...tenant, name } })]),
  );
  // Without the 16 that a scrollbar takes on Windows.
  await page.setViewportSize({ width: 1264, height: 700 });
  await page.goto("/invoices");
  const shop = page.getByRole("link", { name });
  await expect(shop).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await shop.evaluate(cutOff), "pixels of the name").toBe(0);

  api.answer(
    "listPlatformInvoices",
    ok([paidInvoice({ paidAt: "2027-12-22T17:00:00.000Z" })], { total: 1234 }),
  );
  await page.goto("/invoices?status=all");
  const paidOn = page.getByText("Dibayar 23 Des 2027");
  await expect(paidOn).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await paidOn.evaluate(cutOff), "pixels of the date").toBe(0);

  await page.goto("/invoices?status=paid");
  const order = page.getByRole("button", { name: /Urutan tagihan/ });
  await expect(order).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const top = async (locator: Locator) => (await locator.boundingBox())?.y;
  expect(await top(page.getByRole("searchbox")), "the line of the search").toBe(
    await top(order),
  );
});

test("an old name of 100 characters shows in full and widens nothing", async ({
  page,
  api,
  checkPage,
}) => {
  const renamed = invoice({ buyerName: "W".repeat(100) });
  api.answer("listPlatformInvoices", ok([renamed]));
  api.answer("getPlatformInvoice", ok(renamed));
  // Without the 16 that a scrollbar takes on Windows.
  await page.setViewportSize({ width: 1264, height: 700 });
  await page.goto("/invoices");
  const oldName = page.getByText(`Di tagihan: ${renamed.buyerName}`);
  await expect(oldName).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await oldName.evaluate(cutOff), "pixels in the list").toBe(0);
  const table = page
    .getByRole("region")
    .filter({ has: page.getByRole("table") });
  expect(await table.evaluate(hiddenWidth), "pixels of the table").toBe(0);

  await page.setViewportSize({ width: 320, height: 640 });
  await page.getByRole("button", { name: /^Tandai lunas/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(renamed.buyerName)).toBeVisible();
  expect(await dialog.evaluate(hiddenWidth), "pixels of the dialog").toBe(0);
  await checkPage();
});

function hiddenWidth({ scrollWidth, clientWidth }: Element): number {
  return scrollWidth - clientWidth;
}

/** How much of a text the line in its cell hides. */
function cutOff(text: Element): number {
  const line = text.closest("div")!;
  return line.scrollWidth - line.clientWidth;
}
