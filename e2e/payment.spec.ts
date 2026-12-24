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

  // The calendar opens on today. A week up and a day back is 16 December.
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Hari ini, Kamis, 24 Desember 2026" }),
  ).toBeFocused();
  await checkPage();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toHaveText("16 Des 2026");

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
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(date).toHaveText("23 Des 2026");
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
