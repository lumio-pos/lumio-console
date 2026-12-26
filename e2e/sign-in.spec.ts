import { session } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import {
  appCodeField,
  emailCode,
  emailCodeField,
  emailField,
  expect,
  openCodePage,
  test,
} from "./test.ts";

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

  await emailField(page).fill(session().email);
  await submitPastApp();
  await page.getByRole("button", { name: "Kirim kode" }).click();
  await emailCodeField(page).fill(emailCode);
  await submitPastApp();
  await page.getByRole("button", { name: "Lanjut" }).click();
  await appCodeField(page).fill("482913");
  await submitPastApp();
  api.answer("completePlatformSignIn", ok(session()));
  await page.getByRole("button", { name: "Masuk" }).click();

  // Every page still held what was typed, so the sign-in goes through.
  await expect(
    page.getByRole("heading", { name: "Belum ada toko" }),
  ).toBeVisible();
  expect(navigations).toEqual([]);
});

test("shows every message of the last page on a small screen", async ({
  page,
  api,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/sign-in");
  const alert = page.getByRole("alert");
  const submit = page.getByRole("button", { name: "Masuk" });

  await openCodePage(page);
  await submit.click();
  await expect(
    page.getByText("Tulis 6 angka dari aplikasi autentikator."),
  ).toBeInViewport();
  await checkPage();

  api.answer("completePlatformSignIn", fail(401, "E-700001"));
  await appCodeField(page).fill("482913");
  await submit.click();
  await expect(alert).toContainText("Kode autentikator salah");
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
    "completePlatformSignIn",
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

test('a double click on "Masuk" sends the code once', async ({ page, api }) => {
  const answer = held(ok(session()));
  // A second request finds no answer, which fails the test.
  api.answer("completePlatformSignIn", [answer]);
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
