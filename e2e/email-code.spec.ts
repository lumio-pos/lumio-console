import type { Page } from "@playwright/test";
import { session, signInStep } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import {
  appCodeField,
  emailCode,
  emailCodeField,
  emailField,
  expect,
  keptInBrowser,
  openCodePage,
  openEmailCodePage,
  test,
} from "./test.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name });

test.beforeEach(({ api }) => {
  api.answer("completePlatformSignIn", ok(session()));
});

test("leads from a page through the sign-in and back to it, with the keyboard only", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  const wanted = "/tidak-ada?dari=email#bagian";
  const answer = held(ok(null));
  const lastAnswer = held(ok(session()));
  api.answer("startPlatformEmailSignIn", [answer]);
  api.answer("completePlatformSignIn", [lastAnswer]);
  await page.goto(wanted);

  await expect(emailField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await expect(page).toHaveTitle("Masuk · Lumio Console");
  await checkPage();
  const entries = await page.evaluate(() => history.length);
  await page.keyboard.type(session().email);
  await page.keyboard.press(tab);
  const send = button(page, "Kirim kode");
  await expect(send).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(send.getByLabel("Memuat")).toBeVisible();
  await checkPage();
  answer.release();

  await expect(emailCodeField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await checkPage();
  await page.keyboard.type(emailCode);
  await page.keyboard.press(tab);
  await expect(button(page, "Lanjut")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(appCodeField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await checkPage();
  const kept = await keptInBrowser(page);
  for (const secret of [session().email, emailCode]) {
    expect(kept).not.toContain(secret);
  }
  await page.keyboard.type("482913");
  await page.keyboard.press(tab);
  const submit = button(page, "Masuk");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(submit.getByLabel("Memuat")).toBeVisible();
  await checkPage();
  lastAnswer.release();

  await expect(page).toHaveURL(wanted);
  await expect(
    page.getByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeFocused();
  // The page took the place of the sign-in, so Back does not lead there.
  expect(await page.evaluate(() => history.length)).toBe(entries);
  const left = await keptInBrowser(page);
  for (const secret of [session().email, session().csrfToken, emailCode]) {
    expect(left).not.toContain(secret);
  }
});

test("shows every message on a small screen", async ({
  page,
  api,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/sign-in");
  const alert = page.getByRole("alert");

  await button(page, "Kirim kode").click();
  await expect(page.getByText("Tulis email kamu.")).toBeInViewport();
  await checkPage();

  await openEmailCodePage(page);
  await button(page, "Lanjut").click();
  await expect(page.getByText(/^Tulis kode dari email/)).toBeInViewport();
  await checkPage();

  await button(page, "Kirim lagi").click();
  await expect(alert).toContainText("Kode baru dikirim kalau");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(emailCodeField(page)).toBeFocused();
  await expect(emailCodeField(page)).toBeInViewport({ ratio: 1 });
  await checkPage();

  api.answer("confirmPlatformEmailSignIn", fail(401, "E-700001"));
  await page.keyboard.type(emailCode);
  await button(page, "Lanjut").click();
  await expect(alert).toContainText("Kode salah atau sudah tidak berlaku");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(emailCodeField(page)).toBeFocused();
  await expect(emailCodeField(page)).toBeInViewport({ ratio: 1 });
  await checkPage();

  api.answer("confirmPlatformEmailSignIn", ok(signInStep));
  api.answer("completePlatformSignIn", [
    fail(401, "E-700001"),
    fail(401, "E-700026"),
  ]);
  await page.keyboard.type(emailCode);
  await button(page, "Lanjut").click();
  await expect(appCodeField(page)).toBeFocused();
  await page.keyboard.type("482913");
  await page.keyboard.press("Enter");
  await expect(alert).toContainText("Kode autentikator salah");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await checkPage();

  await appCodeField(page).fill("482913");
  await page.keyboard.press("Enter");
  await expect(alert).toContainText("Waktu untuk masuk habis.");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(emailField(page)).toBeFocused();
  await expect(emailField(page)).toHaveValue(session().email);
  await checkPage();

  api.answer(
    "startPlatformEmailSignIn",
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  await button(page, "Kirim kode").click();
  await expect(alert).toHaveText(
    "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
  );
  await expect(button(page, "Kirim kode")).toBeDisabled();
  await checkPage();
});

/** The second click of a double click whose first click opened this page. */
async function clickSecondTime(page: Page, name: string) {
  // Where the pointer stands depends on the size of the page before.
  await button(page, name).hover();
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
}

for (const { opened, open, names, field } of [
  {
    opened: "the first page",
    open: async (page: Page) => {
      await openEmailCodePage(page);
      await button(page, "Ubah email").click();
    },
    names: ["Kirim kode"],
    field: emailField,
  },
  {
    opened: "the page for the email code",
    open: openEmailCodePage,
    names: ["Lanjut", "Kirim lagi", "Ubah email"],
    field: emailCodeField,
  },
  {
    opened: "the second step",
    open: openCodePage,
    names: ["Masuk", "Pakai kode pemulihan", "Ubah email"],
    field: appCodeField,
  },
]) {
  for (const name of names) {
    test(`the second click of a double click that opened ${opened} does not press "${name}"`, async ({
      page,
    }) => {
      await page.goto("/sign-in");
      await expect(emailField(page)).toBeFocused();
      await open(page);
      await expect(field(page)).toBeFocused();

      await clickSecondTime(page, name);

      await expect(button(page, name)).toBeEnabled();
      await expect(field(page)).toBeFocused();
      await expect(page.getByText(/^Tulis /)).toHaveCount(0);
      await expect(page.getByRole("alert")).toHaveCount(0);
    });
  }
}

for (const { name, open, next } of [
  {
    name: "Kirim kode",
    open: (page: Page) => emailField(page).fill(session().email),
    next: emailCodeField,
  },
  {
    name: "Lanjut",
    open: async (page: Page) => {
      await openEmailCodePage(page);
      await page.keyboard.type(emailCode);
    },
    next: appCodeField,
  },
  {
    name: "Kirim lagi",
    open: openEmailCodePage,
    next: (page: Page) => page.getByRole("alert"),
  },
]) {
  test(`a double click on "${name}" sends one request`, async ({
    page,
    api,
  }) => {
    await page.goto("/sign-in");
    await open(page);
    // A second request finds no answer, which fails the test.
    api.answer("startPlatformEmailSignIn", [ok(null)]);
    api.answer("confirmPlatformEmailSignIn", [ok(signInStep)]);

    await button(page, name).dblclick();

    await expect(next(page)).toBeVisible();
  });
}

test("a reload starts again, because no email and no code is kept", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await openCodePage(page);

  await page.reload();

  await expect(emailField(page)).toHaveValue("");
  await expect(appCodeField(page)).toHaveCount(0);
});
