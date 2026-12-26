import type { Page } from "@playwright/test";
import {
  account,
  recoveryCodes,
  setupToken,
} from "../src/testing/account-setup.ts";
import { session } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import { button, expect, keptInBrowser, test } from "./test.ts";

const link = `/setup#token=${setupToken}`;
const secrets = [setupToken, account.secret, ...recoveryCodes];

const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name });
const nameField = (page: Page) =>
  page.getByRole("textbox", { name: "Nama passkey" });
const codeField = (page: Page) =>
  page.getByRole("textbox", { name: /^2. Ketik kode/ });
const checkbox = (page: Page) =>
  page.getByRole("checkbox", { name: /^Kode sudah saya simpan/ });
async function openAuthenticatorPage(page: Page) {
  await page.goto(link);
  await button(page, "Pakai aplikasi autentikator").click();
  await expect(heading(page, "Hubungkan autentikator")).toBeVisible();
}

async function openCodesPage(page: Page) {
  await openAuthenticatorPage(page);
  await codeField(page).fill("482913");
  await page.keyboard.press("Enter");
  await expect(heading(page, "Simpan kode pemulihan")).toBeVisible();
}

test.beforeEach(({ api }) => {
  // One answer each: a second secret would make the scan of the first worthless.
  api.answer("startPlatformSetup", [ok(account)]);
  api.answer("completePlatformSetup", [ok({ recoveryCodes })]);
});

test("leads from the link into the console with the keyboard only, and tells the secrets to nobody but the API", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  const told = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    // The browser does not send this part.
    url.hash = "";
    const sent = `${url.href} ${request.postData()}`;
    if (secrets.some((secret) => sent.includes(secret))) told.add(url.pathname);
  });
  page.on("console", (message) => {
    if (secrets.some((secret) => message.text().includes(secret)))
      told.add("console");
  });
  await page.goto(link);

  await expect(nameField(page)).toBeFocused();
  await expect(page).toHaveURL("/setup/account");
  await expect(page).toHaveTitle("Aktifkan akun · Lumio Console");
  await checkPage();
  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press(tab);
  await expect(button(page, "Buat passkey")).toBeFocused();
  await page.keyboard.press(tab);
  await expect(button(page, "Pakai aplikasi autentikator")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(codeField(page)).toBeFocused();
  await expect(page).toHaveURL("/setup/account");
  await expect(page).toHaveTitle("Hubungkan autentikator · Lumio Console");
  await checkPage();
  const kept = await keptInBrowser(page);
  for (const secret of secrets) expect(kept).not.toContain(secret);
  await page.keyboard.type("482913");
  await page.keyboard.press("Enter");

  await expect(heading(page, "Simpan kode pemulihan")).toBeFocused();
  await expect(page).toHaveTitle("Simpan kode pemulihan · Lumio Console");
  await checkPage();
  await page.keyboard.press(tab);
  await expect(button(page, "Salin semua kode")).toBeFocused();
  await page.keyboard.press(tab);
  await expect(checkbox(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(checkbox(page)).toBeChecked();
  await checkPage();
  await page.keyboard.press(tab);
  api.answer("getPlatformSession", ok(session({ email: account.email })));
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/shops");
  await expect(heading(page, "Belum ada toko")).toBeVisible();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  const left = await keptInBrowser(page);
  for (const secret of secrets) expect(left).not.toContain(secret);
  expect([...told].toSorted()).toEqual([
    "/api/platform/auth/setup",
    "/api/platform/auth/setup/start",
  ]);
});

test("a reload says to open the link again, because the token is in memory only", async ({
  page,
}) => {
  await openAuthenticatorPage(page);

  await page.reload();

  await expect(heading(page, "Buka lagi link aktivasimu")).toBeVisible();
});

test("asks before the recovery codes go, and Back does not bring them back", async ({
  page,
  checkPage,
}) => {
  const questions: string[] = [];
  page.on("dialog", (dialog) => {
    questions.push(dialog.type());
    return dialog.dismiss();
  });
  // The link of an earlier mail in the same tab, so that Back has a page to go
  // to.
  await page.goto("/setup");
  await expect(heading(page, "Buka lagi link aktivasimu")).toBeVisible();
  await checkPage();
  await openCodesPage(page);

  // Not page.reload() and page.goBack(), which wait for the page that does not
  // come.
  await page.evaluate(() => setTimeout(() => location.reload()));
  await expect.poll(() => questions).toEqual(["beforeunload"]);
  await page.evaluate(() => setTimeout(() => history.back()));
  await expect.poll(() => questions).toEqual(["beforeunload", "beforeunload"]);
  await expect(page.getByText(recoveryCodes[0])).toBeVisible();

  await page.getByText(/^Kode sudah saya simpan/).click();
  // An API that starts no session, so the sign-in follows.
  await button(page, "Masuk ke Console").click();
  await expect(page.getByRole("alert")).toContainText("Akunmu aktif.");
  await page.goBack();

  await expect(heading(page, "Buka lagi link aktivasimu")).toBeVisible();
  expect(questions).toHaveLength(2);
});

test("asks before a reload drops the answer that holds the recovery codes", async ({
  page,
  api,
}) => {
  const answer = held(ok({ recoveryCodes }));
  api.answer("completePlatformSetup", [answer]);
  const questions: string[] = [];
  page.on("dialog", (dialog) => {
    questions.push(dialog.type());
    return dialog.dismiss();
  });
  await openAuthenticatorPage(page);
  await codeField(page).fill("482913");
  const sent = page.waitForRequest("**/api/platform/auth/setup");
  await page.keyboard.press("Enter");
  await sent;

  await page.evaluate(() => setTimeout(() => location.reload()));

  await expect.poll(() => questions).toEqual(["beforeunload"]);
  answer.release();
  await expect(heading(page, "Simpan kode pemulihan")).toBeVisible();
});

test("shows the start of every page and every message on a small screen", async ({
  page,
  api,
  device,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  api.answer("completePlatformSetup", [
    fail(400, "E-700003"),
    ok({ recoveryCodes }),
  ]);
  await page.goto(link);
  await nameField(page).fill("");
  await button(page, "Buat passkey").click();
  await expect(
    page.getByText("Tulis nama untuk passkey ini."),
  ).toBeInViewport();
  await checkPage();

  await device.setAccepts(false);
  await nameField(page).fill("Laptop kantor");
  await button(page, "Buat passkey").click();
  await expect(page.getByRole("alert")).toContainText("Passkey belum dibuat");
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await checkPage();

  await button(page, "Pakai aplikasi autentikator").click();
  // The code comes after the scan, so the focus does not scroll down to it.
  await expect(heading(page, "Hubungkan autentikator")).toBeFocused();
  await expect(heading(page, "Hubungkan autentikator")).toBeInViewport({
    ratio: 1,
  });
  await checkPage();

  // A window zoomed to 400 %, where the first page has to scroll too.
  await page.setViewportSize({ width: 320, height: 256 });
  await button(page, "Pilih cara lain").click();
  await expect(nameField(page)).toBeFocused();
  await expect(heading(page, "Aktifkan akunmu")).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 320, height: 480 });
  await button(page, "Pakai aplikasi autentikator").click();

  await button(page, "Aktifkan akun").click();
  await expect(page.getByText(/^Tulis 6 angka/)).toBeInViewport();
  await codeField(page).fill("482913");
  await button(page, "Aktifkan akun").click();
  await expect(codeField(page)).toBeFocused();
  await expect(codeField(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await checkPage();

  await codeField(page).fill("117204");
  await button(page, "Aktifkan akun").click();
  await expect(heading(page, "Simpan kode pemulihan")).toBeInViewport({
    ratio: 1,
  });
  await checkPage();
});
