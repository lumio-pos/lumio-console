import type { Page } from "@playwright/test";
import { session } from "../src/testing/session.ts";
import { fail, ok } from "./answers.ts";
import { expect, test } from "./test.ts";

// Playwright turns off the cache that lets Back bring a whole page back, and
// the small headless build of Chromium has none.
test.use({
  channel: "chromium",
  launchOptions: { ignoreDefaultArgs: ["--disable-back-forward-cache"] },
});
test.skip(
  ({ browserName }) => browserName !== "chromium",
  "Playwright can turn the cache on in Chromium only",
);

/** A browser that loads the page again would pass without the app's help. */
function noteReturn(page: Page) {
  return page.evaluate(() => {
    addEventListener("pageshow", ({ persisted }) => {
      sessionStorage.setItem("persisted", String(persisted));
    });
  });
}

/** Back to a page that the browser kept in its memory. */
async function goBack(page: Page, entries: number) {
  const loaded = page.waitForEvent("load");
  await page.evaluate((delta) => history.go(delta), -entries);
  await loaded;
  expect(await page.evaluate(() => sessionStorage.getItem("persisted"))).toBe(
    "true",
  );
}

test("Back from another page does not show who was signed in before", async ({
  page,
  api,
}) => {
  api.answer("getPlatformSession", ok(session()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Halo, Rina" })).toBeVisible();
  await noteReturn(page);
  await page.goto("/tidak-ada");
  await page.getByRole("link", { name: "Ke halaman utama" }).click();
  api.answer("deletePlatformSession", [ok(null)]);
  api.answer("getPlatformSession", fail(401, "E-110006"));
  await page.getByRole("button", { name: "Keluar" }).click();
  const heading = page.getByRole("heading", { name: "Masuk ke Console" });
  await expect(heading).toBeVisible();

  await goBack(page, 2);

  await expect(heading).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue("");
});

test("Back to the sign-in does not bring a typed password back", async ({
  page,
}) => {
  await page.goto("/sign-in");
  const email = page.getByRole("textbox", { name: "Email" });
  await email.fill(session().email);
  await page
    .getByRole("textbox", { name: "Kata sandi" })
    .fill("kopi-tubruk-pagi");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Ketik kode autentikator" }),
  ).toBeVisible();
  await noteReturn(page);
  await page.goto("/tidak-ada");
  await expect(email).toBeVisible();

  await goBack(page, 1);

  await expect(email).toHaveValue("");
});
