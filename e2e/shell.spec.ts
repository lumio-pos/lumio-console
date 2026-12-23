import { session } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import { expect, test } from "./test.ts";

test("works with the keyboard, from the skip link to the sign-out", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  api.answer("getPlatformSession", ok(session()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Halo, Rina" })).toBeVisible();
  const entries = await page.evaluate(() => history.length);

  await page.keyboard.press(tab);
  const skipLink = page.getByRole("link", { name: "Langsung ke isi" });
  await expect(skipLink).toBeFocused();
  // Out of sight without the focus.
  await expect(skipLink).toHaveCSS("clip-path", "none");
  await checkPage();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  expect(await page.evaluate(() => history.length)).toBe(entries);

  await page.keyboard.press(`Shift+${tab}`);
  const signOut = page.getByRole("button", { name: "Keluar" });
  await expect(signOut).toBeFocused();
  const answer = held(ok(null));
  api.answer("deletePlatformSession", [answer]);
  await page.keyboard.press("Enter");
  await expect(signOut.getByLabel("Memuat")).toBeVisible();
  await expect(signOut).toBeFocused();
  await checkPage();
  api.answer("getPlatformSession", fail(401, "E-110006"));
  answer.release();
  await expect(
    page.getByRole("heading", { name: "Masuk ke Lumio Console" }),
  ).toBeFocused();
});

// The longest that the API takes for each, without a place to break.
const longNames = {
  person: "Kusumowardhani".repeat(8).slice(0, 100),
  role: "PenanggungJawabWilayah".repeat(3).slice(0, 60),
};
for (const width of [1280, 320]) {
  test(`fits long names and the sign-out in a window ${width} wide`, async ({
    page,
    api,
    checkPage,
  }) => {
    const role = { ...session().role, name: longNames.role };
    api.answer(
      "getPlatformSession",
      ok(session({ name: longNames.person, role })),
    );
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: `Halo, ${longNames.person}` }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Keluar" })).toBeInViewport({
      ratio: 1,
    });
    await checkPage();
  });
}
