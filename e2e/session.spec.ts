import type { Page } from "@playwright/test";
import { invoice, paidInvoice } from "../src/testing/invoices.ts";
import { session } from "../src/testing/session.ts";
import { shop } from "../src/testing/shops.ts";
import { fail, held, ok } from "./answers.ts";
import {
  emailField,
  expect,
  keptInBrowser,
  openCodePage,
  test,
} from "./test.ts";

const MINUTE = 60_000;

/** A headless browser never hides a tab, so the person comes back by hand. */
const comeBack = (page: Page) =>
  page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );

const notice = (page: Page) =>
  page.getByText("Sesimu berakhir. Masuk lagi untuk lanjut.");

/**
 * Reads the session and the open list now, as the last requests before nobody
 * is there. Only for a page with a list of shops or invoices.
 */
async function sendLastRequest(page: Page) {
  const answers = [
    /\/auth\/get-session$/,
    /\/platform\/(tenants|invoices)\?/,
  ].map((url) => page.waitForResponse(url));
  await comeBack(page);
  for (const answer of answers) await (await answer).finished();
}

/**
 * Counts the requests to the API from here on that can keep a session alive or
 * bring its data back. The one for the ways to sign in reads no session.
 */
function countRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (!pathname.startsWith("/api/")) return;
    if (pathname !== "/api/platform/auth/sign-in/methods") count++;
  });
  return () => count;
}

test("a session that ends in the middle of work leads back there, also after a reload", async ({
  page,
  api,
  checkPage,
}) => {
  api.answer("getPlatformSession", ok(session()));
  await page.goto("/tidak-ada");
  const heading = page.getByRole("heading", {
    name: "Halaman tidak ditemukan",
  });
  await expect(heading).toBeVisible();
  const entries = await page.evaluate(() => history.length);

  api.answer("getPlatformSession", fail(401, "E-110006"));
  await comeBack(page);
  await expect(page.getByRole("alert")).toHaveText(
    "Sesimu berakhir. Masuk lagi untuk lanjut.",
  );
  await expect(page).toHaveURL("/sign-in");
  const email = emailField(page);
  await expect(email).toHaveValue("");
  await expect(email).toBeFocused();
  await checkPage();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  expect(await keptInBrowser(page)).not.toContain(session().email);

  await page.reload();
  await expect(email).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);

  api.answer("completePlatformSignIn", ok(session()));
  await openCodePage(page);
  await page.keyboard.type("482913");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tidak-ada");
  await expect(heading).toBeFocused();
});

test.describe("30 minutes after the last request", () => {
  const start = new Date("2026-12-26T03:00:00Z").getTime();
  const shopLink = (page: Page) =>
    page.getByRole("link", { name: shop().name });

  async function openShops(page: Page) {
    await page.goto("/shops");
    await expect(shopLink(page)).toBeVisible();
  }

  /** For pages of one browser context, which share the clock. */
  async function expectEndIn30Minutes(...pages: [Page, ...Page[]]) {
    const { clock } = pages[0];
    await clock.runFor(30 * MINUTE - 1000);
    for (const page of pages) await expect(shopLink(page)).toBeVisible();
    await clock.runFor(1000);
    await clock.resume();
    for (const page of pages) await expect(notice(page)).toBeVisible();
  }

  test.beforeEach(async ({ page, api }) => {
    await page.clock.install({ time: start });
    // The session still lives for the API in all of these tests, so a read that
    // nobody asked for would bring the data back.
    api.answer("getPlatformSession", ok(session()));
    api.answer("listPlatformTenants", ok([shop()]));
  });

  test("the sign-in takes the place of the page, keeps nothing and leads back", async ({
    page,
    api,
    checkPage,
  }) => {
    await openShops(page);
    await page.clock.pauseAt(start + 5 * MINUTE);
    await sendLastRequest(page);
    const requests = countRequests(page);

    await expectEndIn30Minutes(page);
    await expect(page).toHaveURL("/sign-in");
    await expect(page).toHaveTitle("Masuk · Lumio Console");
    await expect(emailField(page)).toBeFocused();
    await checkPage();
    const left =
      (await page.locator("body").innerText()) + (await keptInBrowser(page));
    const { name, email, csrfToken, staffId } = session();
    for (const text of [shop().name, name, email, csrfToken, staffId]) {
      expect(left).not.toContain(text);
    }
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
      "lumio-console.last-request-at",
    ]);
    expect(requests()).toBe(0);

    api.answer("completePlatformSignIn", ok(session()));
    await openCodePage(page);
    await page.keyboard.type("482913");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/shops");
    await expect(shopLink(page)).toBeVisible();
  });

  test("the sign-in opens without a connection too", async ({
    page,
    context,
  }) => {
    await openShops(page);
    await context.setOffline(true);
    await page.clock.runFor(31 * MINUTE);

    await expect(notice(page)).toBeVisible();
    await expect(emailField(page)).toBeVisible();
  });

  test("a request just before the end starts them again", async ({ page }) => {
    await openShops(page);
    await page.clock.pauseAt(start + 5 * MINUTE);
    await sendLastRequest(page);
    await page.clock.runFor(30 * MINUTE - 1000);
    await sendLastRequest(page);

    await expectEndIn30Minutes(page);
  });

  test("a request in one tab keeps the other open", async ({
    page,
    context,
  }) => {
    await openShops(page);
    const other = await context.newPage();
    await openShops(other);
    await page.clock.pauseAt(start + 5 * MINUTE);
    await sendLastRequest(page);
    await page.clock.runFor(20 * MINUTE);
    await sendLastRequest(other);

    await expectEndIn30Minutes(page, other);
  });

  test("a computer that slept closes the page within a minute", async ({
    page,
  }) => {
    await openShops(page);
    await page.clock.pauseAt(start + 5 * MINUTE);
    const requests = countRequests(page);

    // Unlike fastForward this leaves the timers behind, as a sleep does.
    await page.clock.setSystemTime(start + 8 * 60 * MINUTE);
    await page.clock.runFor(MINUTE);
    await page.clock.resume();

    await expect(notice(page)).toBeVisible();
    expect(requests()).toBe(0);
  });

  for (const event of ["visibilitychange", "online"]) {
    test(`${event} after a sleep closes the page at once`, async ({ page }) => {
      await openShops(page);
      await page.clock.pauseAt(start + 5 * MINUTE);
      const requests = countRequests(page);

      await page.clock.setSystemTime(start + 8 * 60 * MINUTE);
      await page.evaluate(
        (type) => document.dispatchEvent(new Event(type, { bubbles: true })),
        event,
      );
      // Far less than the minute of the timer.
      await page.clock.runFor(1000);
      await expect(shopLink(page)).toHaveCount(0);
      await page.clock.resume();
      await expect(notice(page)).toBeVisible();
      expect(requests()).toBe(0);

      // The session lives on through another tab.
      await comeBack(page);
      await expect(shopLink(page)).toBeVisible();
    });
  }

  test("a payment that is on its way at the end still shows its result", async ({
    page,
    api,
  }) => {
    api.answer("listPlatformInvoices", ok([invoice()]));
    api.answer("getPlatformInvoice", ok(invoice()));
    const answer = held(ok(paidInvoice()));
    api.answer("markPlatformInvoicePaid", [answer]);
    await page.goto("/invoices");
    await page.getByRole("button", { name: /^Tandai lunas/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^Tanggal transfer/ }).click();
    await page.getByRole("button", { name: /23 Desember/ }).click();
    await dialog.getByRole("textbox").fill("BCA 2312 0450");
    await page.clock.pauseAt(start + 5 * MINUTE);
    await sendLastRequest(page);
    await page.clock.runFor(30 * MINUTE - 1000);
    await dialog.getByRole("button", { name: "Tandai lunas" }).click();
    await page.clock.runFor(10_000);
    await expect(dialog.getByLabel("Memuat")).toBeVisible();

    answer.release();
    await page.clock.resume();
    await expect(
      page.getByText("INV-100112 dari Kopi Senja sudah lunas"),
    ).toBeVisible();

    await page.clock.runFor(31 * MINUTE);
    await expect(notice(page)).toBeVisible();
  });

  test("whoever signed out sees no notice, and another tab closes", async ({
    page,
    api,
    context,
  }) => {
    await openShops(page);
    const other = await context.newPage();
    await openShops(other);
    api.answer("deletePlatformSession", ok(null));
    api.answer("getPlatformSession", fail(401, "E-110006"));
    await page.getByRole("button", { name: "Keluar" }).click();
    await expect(emailField(page)).toBeVisible();
    await expect(notice(page)).toHaveCount(0);

    await page.clock.runFor(31 * MINUTE);

    await expect(notice(other)).toBeVisible();
    await expect(emailField(page)).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });
});
