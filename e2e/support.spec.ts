import { getResponse } from "msw";
import type { Page } from "@playwright/test";
import { createExample } from "../draft/extend.handlers.ts";
import {
  addSupport,
  NEW_SHOP_ID,
  REASON,
  SHOP_ID,
} from "../draft/support.handlers.ts";
import { expect, test } from "./test.ts";

const SHOP = `/shops/${SHOP_ID}`;

/**
 * The example shop answers, with a state that changes, in place of the single
 * answers of the other tests. It is always 14.40 in WIB: soon after midnight the
 * sales of the last hour are not the ones of today.
 */
async function startSupport(page: Page) {
  const now = new Date("2026-12-24T07:40:00Z");
  await page.clock.setFixedTime(now);
  const draft = addSupport(
    createExample({ signedInAs: "Intan Permata", now: () => now }),
  );
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route) => {
      const request = route.request();
      const response = await getResponse(
        draft.allHandlers,
        new Request(request.url(), {
          method: request.method(),
          headers: { "content-type": "application/json" },
          body: request.postData() ?? undefined,
        }),
      );
      if (!response) return route.fallback();
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: await response.text(),
      });
    },
  );
  return draft;
}

test("from the state of a till to a sale, until the shop ends it", async ({
  page,
  checkPage,
}) => {
  const draft = await startSupport(page);
  await page.goto(SHOP);
  const till = page.getByRole("button", { name: "Kasir A Kemang" });
  await till.click();
  await expect(page.getByText("Isi operasinya tertutup")).toBeVisible();
  await expect(page.getByText("E-200002")).toBeVisible();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(till).toBeFocused();

  await page.getByRole("button", { name: "Minta akses" }).click();
  await page.getByRole("textbox").fill(REASON);
  await checkPage();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Menunggu jawaban toko")).toBeVisible();
  await checkPage();

  draft.allow();
  await page.reload();
  await page.getByRole("link", { name: "Buka penjualan" }).click();
  const sale = page.getByRole("button", { name: "SDR-A-000418" });
  await expect(sale).toBeVisible();
  await checkPage();
  // On the row itself and not on the button in it.
  const row = await page
    .getByRole("row", { name: /SDR-A-000418/ })
    .boundingBox();
  if (!row) throw new Error("the row is not visible");
  await page.mouse.click(row.x + 4, row.y + 4);
  await expect(page.getByText("Disembunyikan")).toBeVisible();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(sale).toBeFocused();

  draft.end();
  await page.getByRole("link", { name: "Operasi gagal" }).click();
  await expect(page.getByRole("alert")).toContainText("Akses sudah berakhir");
  await expect(sale).toBeHidden();
  await checkPage();
});

test("moving over the sales or through them with the keyboard reads none", async ({
  page,
  tab,
}) => {
  const draft = await startSupport(page);
  draft.allow();
  await page.goto(`${SHOP}/sales`);
  const first = page.getByRole("button", { name: "SDR-A-000418" });
  await first.hover();
  await first.focus();
  await page.keyboard.press(tab);
  await expect(
    page.getByRole("button", { name: "BTR-A-000211" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "SDR-A-000417" }).hover();

  const opened = draft.log.filter(({ action }) => action.includes("open_"));
  expect(opened).toEqual([]);
});

test("every page fits in a window 320 wide", async ({ page, checkPage }) => {
  const draft = await startSupport(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`/shops/${NEW_SHOP_ID}`);
  await expect(page.getByText(/^Sudah 15 hari/)).toBeVisible();
  await checkPage();

  await page.goto(SHOP);
  const till = page.getByRole("button", { name: "Kasir A Kemang" });
  await till.click();
  await expect(page.getByText("E-200002")).toBeVisible();
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(till).toBeFocused();
  await page.getByRole("button", { name: "Minta akses" }).click();
  await checkPage();

  draft.allow();
  await page.goto(`${SHOP}/sales`);
  await page.getByRole("button", { name: "SDR-A-000418" }).click();
  await expect(page.getByText("Disembunyikan")).toBeVisible();
  await checkPage();
  await page.goto(`${SHOP}/sales?view=failed`);
  await page.getByRole("button", { name: /^Lihat isi.*21\.08/ }).click();
  await expect(page.getByText("Yang salah")).toBeVisible();
  await checkPage();
});
