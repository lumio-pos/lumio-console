import { session } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import {
  appCodeField,
  emailField,
  expect,
  keptInBrowser,
  openCodePage,
  openPasswordPage,
  password,
  passwordField,
  test,
} from "./test.ts";

test("leads from a page through the sign-in with a password and back to it, with the keyboard only", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  const wanted = "/tidak-ada?dari=email#bagian";
  const answer = held(ok(session()));
  api.answer("createPlatformSession", [answer]);
  await page.goto(wanted);

  await expect(emailField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await expect(page).toHaveTitle("Masuk · Lumio Console");
  await checkPage();
  const entries = await page.evaluate(() => history.length);

  await page.keyboard.type(session().email);
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  await expect(
    page.getByRole("button", { name: "Pakai kata sandi" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(passwordField(page)).toBeFocused();
  await expect(emailField(page)).toHaveValue(session().email);
  await checkPage();
  await page.keyboard.type(password);
  await page.keyboard.press(tab);
  await expect(
    page.getByRole("button", { name: "Tampilkan kata sandi" }),
  ).toBeFocused();
  await page.keyboard.press(tab);
  await expect(page.getByRole("button", { name: "Lanjut" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(appCodeField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await checkPage();
  await page.keyboard.type("482913");
  await page.keyboard.press(tab);
  const submit = page.getByRole("button", { name: "Masuk" });
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(submit.getByLabel("Memuat")).toBeVisible();
  await checkPage();
  answer.release();

  await expect(page).toHaveURL(wanted);
  await expect(
    page.getByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeFocused();
  // The page took the place of the sign-in, so Back does not lead there.
  expect(await page.evaluate(() => history.length)).toBe(entries);
  const kept = await keptInBrowser(page);
  for (const secret of [session().email, session().csrfToken, password]) {
    expect(kept).not.toContain(secret);
  }
});

test("a reload starts the sign-in again, because nothing typed is kept", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await openCodePage(page);
  const kept = await keptInBrowser(page);
  expect(kept).not.toContain(session().email);
  expect(kept).not.toContain(password);

  await page.reload();

  await expect(emailField(page)).toHaveValue("");
  await openPasswordPage(page);
  await expect(passwordField(page)).toHaveValue("");
});

test("a form that a script submits past the app sends nothing and stays", async ({
  page,
  api,
}) => {
  await page.goto("/sign-in");
  const navigations: string[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) navigations.push(request.url());
  });
  const submitPastApp = () =>
    page.locator("form").evaluate((form) => {
      try {
        (form as HTMLFormElement).submit();
      } catch {
        // Firefox throws where the others do nothing. Neither sends the form.
      }
    });

  await openPasswordPage(page, session().email);
  await passwordField(page).fill(password);
  await submitPastApp();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await appCodeField(page).fill("482913");
  await submitPastApp();
  api.answer("createPlatformSession", ok(session()));
  await page.getByRole("button", { name: "Masuk" }).click();

  // Both pages still held what was typed, so the sign-in goes through.
  await expect(
    page.getByRole("heading", { name: "Belum ada toko" }),
  ).toBeVisible();
  expect(navigations).toEqual([]);
});

test("shows every message of both pages on a small screen", async ({
  page,
  api,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/sign-in");
  const alert = page.getByRole("alert");
  const submit = page.getByRole("button", { name: "Masuk" });

  await openPasswordPage(page);
  await page.getByRole("button", { name: "Lanjut" }).click();
  await expect(page.getByText("Tulis email kamu.")).toBeInViewport();
  await checkPage();

  await emailField(page).fill(session().email);
  await passwordField(page).fill(password);
  await page.keyboard.press("Enter");
  await expect(appCodeField(page)).toBeFocused();
  await submit.click();
  await expect(
    page.getByText("Tulis 6 angka dari aplikasi autentikator."),
  ).toBeInViewport();
  await checkPage();

  api.answer("createPlatformSession", fail(401, "E-700001"));
  await appCodeField(page).fill("482913");
  await submit.click();
  await expect(alert).toContainText("Email, kata sandi, atau kode salah");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(appCodeField(page)).toBeFocused();
  await expect(appCodeField(page)).toBeInViewport({ ratio: 1 });
  await checkPage();

  // A window zoomed to 400 %, too short for both. What went wrong comes first.
  await page.setViewportSize({ width: 320, height: 180 });
  await page.keyboard.type("482913");
  // Firefox scrolls to what was typed one frame later. No real answer comes
  // before that, but the one of this test can, and the banner would move away.
  await expect(appCodeField(page)).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(appCodeField(page)).toHaveValue("");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 320, height: 480 });

  api.answer(
    "createPlatformSession",
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  await appCodeField(page).fill("482913");
  await submit.click();
  await expect(alert).toHaveText(
    "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
  );
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(submit).toBeDisabled();
  await checkPage();

  await page.getByRole("button", { name: "Pakai kode pemulihan" }).click();
  await expect(
    page.getByRole("textbox", { name: "Kode pemulihan" }),
  ).toBeFocused();
  await checkPage();
});

for (const name of [
  "Masuk",
  "Pakai kode pemulihan",
  "Ubah email atau kata sandi",
]) {
  test(`the second click of a double click on "Lanjut" does not press "${name}"`, async ({
    page,
  }) => {
    await page.goto("/sign-in");
    await openCodePage(page);

    // Where the pointer stands depends on the size of the page before.
    await page.getByRole("button", { name }).hover();
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.up({ clickCount: 2 });
    await expect(
      page.getByText("Tulis 6 angka dari aplikasi autentikator."),
    ).toHaveCount(0);
    await page.keyboard.type("482913");

    await expect(appCodeField(page)).toHaveValue("482913");
  });
}

test('a double click on "Masuk" sends the code once', async ({ page, api }) => {
  const answer = held(ok(session()));
  // A second request finds no answer, which fails the test.
  api.answer("createPlatformSession", [answer]);
  await page.goto("/sign-in");
  await openCodePage(page);
  await page.keyboard.type("482913");

  const submit = page.getByRole("button", { name: "Masuk" });
  await submit.dblclick();
  await expect(submit.getByLabel("Memuat")).toBeVisible();
  answer.release();

  await expect(
    page.getByRole("heading", { name: "Belum ada toko" }),
  ).toBeVisible();
});
