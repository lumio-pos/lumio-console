import type { Page } from "@playwright/test";
import {
  account,
  recoveryCodes,
  setupToken,
} from "../src/testing/account-setup.ts";
import { session } from "../src/testing/session.ts";
import { fail, ok } from "./answers.ts";
import {
  emailField,
  expect,
  openCodePage,
  openPasswordPage,
  passwordField,
  test,
} from "./test.ts";

// Playwright turns off the cache that lets Back bring a whole page back, and
// the small headless build of Chromium has none. No browser promises to keep a
// page, so these tests hold either way, and src/main.test.tsx sends the event
// of a kept page itself.
test.use({
  channel: "chromium",
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
});
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Playwright can turn the cache on in Chromium only",
);

/** The browser loads the page again, or else the kept page does it itself. */
async function goBack(page: Page, entries: number) {
  const loaded = page.waitForEvent("load");
  await page.evaluate((delta) => history.go(delta), -entries);
  await loaded;
}

test("Back from another page does not show who was signed in before", async ({
  page,
  api,
}) => {
  api.answer("getPlatformSession", ok(session()));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Belum ada toko" }),
  ).toBeVisible();
  await page.goto("/tidak-ada");
  await page.getByRole("link", { name: "Ke halaman utama" }).click();
  api.answer("deletePlatformSession", [ok(null)]);
  api.answer("getPlatformSession", fail(401, "E-110006"));
  await page.getByRole("button", { name: "Keluar" }).click();
  const heading = page.getByRole("heading", { name: "Masuk ke Console" });
  await expect(heading).toBeVisible();

  await goBack(page, 2);

  await expect(heading).toBeVisible();
  await expect(emailField(page)).toHaveValue("");
});

test("Back to the sign-in does not bring a typed password back", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await openCodePage(page);
  await page.goto("/tidak-ada");
  await expect(emailField(page)).toBeVisible();

  await goBack(page, 1);

  await expect(emailField(page)).toHaveValue("");
  await openPasswordPage(page);
  await expect(passwordField(page)).toHaveValue("");
});

test("Back to the set-up does not show the password, the key or the recovery codes", async ({
  page,
  api,
}) => {
  api.answer("startPlatformSetup", ok(account));
  api.answer("completePlatformSetup", ok({ recoveryCodes }));
  page.on("dialog", (dialog) => dialog.accept());
  const passwordField = page.getByRole("textbox", { name: "Buat kata sandi" });

  /** What a kept page has when it comes back, before it loads again. */
  async function leaveAndComeBack() {
    await page.evaluate(() => {
      // What an earlier return noted must not pass for this one.
      sessionStorage.removeItem("content");
      addEventListener("pageshow", () => {
        const fields = [...document.querySelectorAll("input")];
        sessionStorage.setItem(
          "content",
          document.body.outerHTML + fields.map(({ value }) => value).join(),
        );
      });
    });
    await page.goto("/sign-in");
    await goBack(page, 1);
    const content = await page.evaluate(() =>
      sessionStorage.getItem("content"),
    );
    // Loaded again, so nothing of the set-up is left.
    await expect(
      page.getByRole("heading", { name: "Buka lagi link aktivasimu" }),
    ).toBeVisible();
    return content ?? "";
  }

  await page.goto(`/setup#token=${setupToken}`);
  await passwordField.fill("kopi-tubruk-pagi");
  expect(await leaveAndComeBack()).not.toContain("kopi-tubruk-pagi");

  await page.goto(`/setup#token=${setupToken}`);
  await passwordField.fill("kopi-tubruk-pagi");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^MGOK 2N4K/)).toBeVisible();
  expect(await leaveAndComeBack()).not.toContain("MGOK");

  await page.goto(`/setup#token=${setupToken}`);
  await passwordField.fill("kopi-tubruk-pagi");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: /^2. Ketik kode/ }).fill("482913");
  await page.keyboard.press("Enter");
  await expect(page.getByText(recoveryCodes[0])).toBeVisible();
  expect(await leaveAndComeBack()).not.toContain(recoveryCodes[0]);
});
