import { session } from "../src/testing/session.ts";
import { fail, ok } from "./answers.ts";
import { expect, keptInBrowser, test } from "./test.ts";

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
  // A headless browser never hides a tab, so the person comes back by hand.
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true })),
  );
  await expect(page.getByRole("alert")).toHaveText(
    "Sesimu berakhir. Masuk lagi untuk lanjut.",
  );
  await expect(page).toHaveURL("/sign-in");
  const email = page.getByRole("textbox", { name: "Email" });
  await expect(email).toHaveValue("");
  await expect(email).toBeFocused();
  await checkPage();
  expect(await page.evaluate(() => history.length)).toBe(entries);
  expect(await keptInBrowser(page)).not.toContain(session().email);

  await page.reload();
  await expect(email).toHaveValue("");
  await expect(page.getByRole("alert")).toHaveCount(0);

  api.answer("createPlatformSession", ok(session()));
  await email.fill(session().email);
  await page
    .getByRole("textbox", { name: "Kata sandi" })
    .fill("kopi-tubruk-pagi");
  await page.keyboard.press("Enter");
  await page.getByRole("textbox", { name: /^Kode/ }).fill("482913");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/tidak-ada");
  await expect(heading).toBeFocused();
});
