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

test("Back from another page does not show who was signed in before", async ({
  page,
  api,
}) => {
  api.answer("getPlatformSession", ok(session()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Halo, Rina" })).toBeVisible();
  // A browser that loads the page again would pass without the app's help.
  await page.evaluate(() => {
    addEventListener("pageshow", ({ persisted }) => {
      sessionStorage.setItem("persisted", String(persisted));
    });
  });
  await page.goto("/tidak-ada");
  await page.getByRole("link", { name: "Ke halaman utama" }).click();
  api.answer("deletePlatformSession", [ok(null)]);
  api.answer("getPlatformSession", fail(401, "E-110006"));
  await page.getByRole("button", { name: "Keluar" }).click();
  const heading = page.getByRole("heading", { name: "Masuk ke Lumio Console" });
  await expect(heading).toBeVisible();

  const loaded = page.waitForEvent("load");
  await page.evaluate(() => history.go(-2));
  await loaded;

  expect(await page.evaluate(() => sessionStorage.getItem("persisted"))).toBe(
    "true",
  );
  await expect(heading).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue("");
});
