import { session, signInStep } from "../src/testing/session.ts";
import { fail, held, ok } from "./answers.ts";
import {
  button,
  appCodeField,
  emailCodeField,
  emailField,
  expect,
  keptInBrowser,
  test,
} from "./test.ts";

const GOOGLE = "https://accounts.google.com/o/oauth2/v2/auth";
const back = "/sign-in/google?code=4%2F0AQlEd8x&state=1e5";

test.beforeEach(async ({ page, api, baseURL }) => {
  await page.route(`${GOOGLE}*`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<a href="${baseURL}${back}">rina@example.com</a>`,
    }),
  );
  // A second request finds no answer, which fails the test.
  api.answer("startPlatformGoogleSignIn", [
    ok({ authorizationUrl: `${GOOGLE}?state=1e5` }),
  ]);
  api.answer("confirmPlatformGoogleSignIn", [ok(signInStep)]);
  api.answer("completePlatformSignIn", ok(session()));
});

test("leads through Google into the console and keeps no code", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  const start = held(ok({ authorizationUrl: `${GOOGLE}?state=1e5` }));
  const confirm = held(ok(signInStep));
  api.answer("startPlatformGoogleSignIn", [start]);
  api.answer("confirmPlatformGoogleSignIn", [confirm]);
  await page.goto("/sign-in");
  await expect(emailField(page)).toBeFocused();
  await expect(page.getByText("atau", { exact: true })).toBeVisible();
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  const google = button(page, "Masuk dengan Google");
  await expect(google).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(google.getByLabel("Memuat")).toBeVisible();
  await checkPage();
  start.release();

  await page.getByRole("link", { name: "rina@example.com" }).click();
  await expect(page.getByLabel("Memuat")).toBeVisible();
  await expect(page).toHaveURL("/sign-in");
  await expect(page).toHaveTitle("Masuk · Lumio Console");
  await checkPage();
  confirm.release();

  await expect(appCodeField(page)).toBeFocused();
  await checkPage();
  const kept = await keptInBrowser(page);
  expect(kept).not.toContain("0AQlEd8x");
  expect(kept).not.toContain("1e5");
  await page.keyboard.type("482913");
  await page.keyboard.press("Enter");

  await expect(
    page.getByRole("heading", { name: "Belum ada toko" }),
  ).toBeVisible();
  expect(await keptInBrowser(page)).not.toContain("0AQlEd8x");
});

test("sends the code once, also after a reload and after Back", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await button(page, "Masuk dengan Google").dblclick();
  await page.getByRole("link", { name: "rina@example.com" }).click();
  await expect(appCodeField(page)).toBeFocused();

  await page.reload();
  await expect(emailField(page)).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(0);

  await page.goBack();
  await expect(
    page.getByRole("link", { name: "rina@example.com" }),
  ).toBeVisible();
  await page.goForward();
  await expect(emailField(page)).toBeFocused();
  await expect(page).toHaveURL("/sign-in");
  await expect(page.getByRole("alert")).toHaveCount(0);

  await page.goBack();
  await page.goBack();
  await expect(button(page, "Masuk dengan Google")).toBeEnabled();
});

test("a page of Google that comes too late does not take the place of the sign-in", async ({
  page,
  browserName,
}) => {
  // WebKit does stop the page, which was tried with a slow server. But for a page
  // that page.route holds back, Playwright goes on waiting there.
  test.skip(browserName === "webkit");
  let showGoogle = () => {};
  const late = new Promise<void>((resolve) => {
    showGoogle = resolve;
  });
  await page.route(`${GOOGLE}*`, async (route) => {
    await late;
    await route.fulfill({ contentType: "text/html", body: "Google" });
  });
  await page.addInitScript(() => {
    const wait = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, time?: number) =>
      wait(run, time === 30_000 ? 500 : time)) as typeof window.setTimeout;
  });
  await page.goto("/sign-in");
  await emailField(page).fill(session().email);
  await button(page, "Masuk dengan Google").click();
  await expect(page.getByRole("alert")).toContainText(
    "Masuk dengan Google belum selesai",
  );
  showGoogle();
  await page.unrouteAll({ behavior: "wait" });

  await expect(emailField(page)).toHaveValue(session().email);
  await page.keyboard.press("Enter");
  await expect(emailCodeField(page)).toBeFocused();
});

for (const { name, plan } of [
  { name: "Google off", plan: () => ok({ google: false, apple: false }) },
  {
    name: "a slow answer",
    plan: () => held(ok({ google: true, apple: false })),
  },
]) {
  test(`with ${name} the page has no Google and stays where it is`, async ({
    page,
    api,
    checkPage,
    tab,
  }) => {
    const answer = plan();
    api.answer("getPlatformSignInMethods", answer);
    await page.goto("/sign-in");
    await expect(emailField(page)).toBeFocused();
    const place = await emailField(page).boundingBox();
    await checkPage();
    await page.keyboard.type(session().email);
    if ("release" in answer) answer.release();
    await page.keyboard.press(tab);

    await expect(button(page, "Kirim kode")).toBeFocused();
    await expect(page.getByRole("button")).toHaveText([
      "Kirim kode",
      "Masuk dengan passkey",
    ]);
    await expect(page.getByText("atau", { exact: true })).toHaveCount(1);
    expect(await emailField(page).boundingBox()).toEqual(place);
    await page.keyboard.press("Enter");
    await expect(emailCodeField(page)).toBeFocused();
  });
}

test("shows every message on a small screen", async ({
  page,
  api,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  const alert = page.getByRole("alert");

  await page.goto("/sign-in/google?error=access_denied&state=1e5");
  await expect(alert).toContainText("Masuk dengan Google belum selesai");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveURL("/sign-in");
  await checkPage();

  for (const { answer, text } of [
    {
      answer: fail(401, "E-700001"),
      text: "Akun Google ini tidak bisa dipakai",
    },
    {
      answer: fail(503, "E-700032"),
      text: "Google sedang tidak bisa dihubungi",
    },
    {
      answer: fail(429, "E-100007", { retryAfterSeconds: 480 }),
      text: "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
    },
  ]) {
    api.answer("confirmPlatformGoogleSignIn", [answer]);
    await page.goto(back);
    await expect(alert).toContainText(text);
    await expect(alert).toBeInViewport({ ratio: 1 });
    await expect(emailField(page)).toBeFocused();
    await checkPage();
  }

  api.answer("startPlatformGoogleSignIn", fail(404, "E-700036"));
  await page.goto("/sign-in");
  await button(page, "Masuk dengan Google").click();
  await expect(alert).toContainText("Masuk dengan Google belum tersedia");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(emailField(page)).toBeFocused();
  await checkPage();
});
