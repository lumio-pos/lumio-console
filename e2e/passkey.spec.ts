import type { Page } from "@playwright/test";
import { account, setupToken } from "../src/testing/account-setup.ts";
import { laptopPasskey, phonePasskey } from "../src/testing/passkey-list.ts";
import { session, signInStep } from "../src/testing/session.ts";
import { fail, ok } from "./answers.ts";
import {
  answeredChallenge,
  appCodeField,
  button,
  emailField,
  expect,
  keptInBrowser,
  openCodePage,
  openEmailCodePage,
  test,
} from "./test.ts";

const challenge = "Qm9sZWggbWFzdWsga2UgQ29uc29sZT8xMjM0NTY3ODk";
const request = ok({
  publicKey: {
    challenge,
    rpId: "localhost",
    allowCredentials: [],
    userVerification: "required",
    timeout: 300_000,
  },
});
const heading = (page: Page, name: string) =>
  page.getByRole("heading", { name });

/** The device gets its passkey in the set-up, which opens the console. */
async function makePasskey(page: Page) {
  await page.goto(`/setup#token=${setupToken}`);
  await expect(heading(page, "Aktifkan akunmu")).toBeVisible();
  const sent = page.waitForRequest("**/api/platform/auth/setup");
  await button(page, "Buat passkey").click();
  return (await sent).postDataJSON() as {
    token: string;
    passkey: { id: string; name: string; credential: unknown };
  };
}

test.beforeEach(({ api }) => {
  // One answer each, so that a second request fails the test.
  api.answer("startPlatformSetup", [ok(account)]);
  api.answer("completePlatformSetup", [ok({ recoveryCodes: [] })]);
  api.answer("startPlatformPasskeySignIn", [request]);
  api.answer("completePlatformPasskeySignIn", [ok(session())]);
});

test("a passkey from the set-up signs in later, with the keyboard only, and leaves nothing behind", async ({
  page,
  api,
  device: _device,
  checkPage,
  tab,
}) => {
  const { passkey, ...rest } = await makePasskey(page);
  expect(rest).toEqual({ token: setupToken });
  expect(passkey.name).toMatch(/ di /);
  expect(answeredChallenge(passkey.credential)).toBe(
    account.passkey.publicKey.challenge,
  );
  // No session came of it, so the sign-in follows.
  await expect(page.getByRole("alert")).toContainText(
    "Akunmu aktif. Masuk dengan passkey yang baru kamu buat.",
  );
  await expect(emailField(page)).toBeFocused();
  await checkPage();

  for (const name of [
    "Kirim kode",
    "Masuk dengan Google",
    "Masuk dengan passkey",
  ]) {
    await page.keyboard.press(tab);
    await expect(button(page, name)).toBeFocused();
  }
  const sent = page.waitForRequest("**/api/platform/auth/sign-in/passkey");
  await page.keyboard.press("Enter");
  const { credential } = (await sent).postDataJSON() as { credential: unknown };
  expect(answeredChallenge(credential)).toBe(challenge);

  api.answer("getPlatformSession", ok(session()));
  await expect(heading(page, "Belum ada toko")).toBeVisible();
  const kept = await keptInBrowser(page);
  for (const secret of [challenge, passkey.id, setupToken]) {
    expect(kept).not.toContain(secret);
  }
});

test("a set-up with a passkey opens the console, and Back does not lead to it again", async ({
  page,
  api,
  device: _device,
}) => {
  await page.goto("/setup");
  api.answer("getPlatformSession", ok(session({ email: account.email })));
  await makePasskey(page);
  await expect(page).toHaveURL("/shops");
  await expect(heading(page, "Belum ada toko")).toBeVisible();
  await expect(page.getByText("Simpan kode pemulihan")).toHaveCount(0);

  await page.goBack();
  await expect(heading(page, "Aktifkan akunmu")).toHaveCount(0);
});

test("a double click asks for one passkey", async ({
  page,
  api,
  device: _device,
}) => {
  await makePasskey(page);
  await expect(emailField(page)).toBeFocused();
  api.answer("getPlatformSession", ok(session()));
  await button(page, "Masuk dengan passkey").dblclick();
  await expect(heading(page, "Belum ada toko")).toBeVisible();
});

test("shows every page and message of the sign-in on a small screen", async ({
  page,
  api,
  device,
  checkPage,
}) => {
  // A small phone whose keyboard is open.
  await page.setViewportSize({ width: 320, height: 480 });
  await makePasskey(page);
  await expect(emailField(page)).toBeFocused();
  const alert = page.getByRole("alert");

  await device.setAccepts(false);
  await button(page, "Masuk dengan passkey").click();
  await expect(alert).toContainText("Masuk dengan passkey belum selesai");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(emailField(page)).toBeFocused();
  await checkPage();

  await device.setAccepts(true);
  api.answer("startPlatformPasskeySignIn", request);
  api.answer("completePlatformPasskeySignIn", fail(401, "E-700001"));
  await button(page, "Masuk dengan passkey").click();
  await expect(alert).toContainText("Passkey ini tidak bisa dipakai");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await checkPage();

  api.answer(
    "confirmPlatformEmailSignIn",
    ok({ ...signInStep, hasPasskey: true }),
  );
  await openCodePage(page);
  await checkPage();
  await button(page, "Pakai passkey").click();
  await expect(alert).toContainText("Passkey ini tidak bisa dipakai");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(appCodeField(page)).toBeFocused();
  await checkPage();

  api.answer(
    "confirmPlatformEmailSignIn",
    ok({ ...signInStep, hasAuthenticator: false, hasPasskey: true }),
  );
  await button(page, "Ubah email").click();
  await openEmailCodePage(page);
  await page.keyboard.type("7K2-M9QX-B4T");
  await page.keyboard.press("Enter");
  await expect(heading(page, "Lanjut dengan passkey")).toBeFocused();
  await expect(heading(page, "Lanjut dengan passkey")).toBeInViewport({
    ratio: 1,
  });
  await checkPage();
  await button(page, "Pakai passkey").click();
  await expect(alert).toContainText("Passkey ini tidak bisa dipakai");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await checkPage();
});

test("one's own passkeys: from the name to the list, add and remove, with the keyboard only", async ({
  page,
  api,
  device: _device,
  checkPage,
  tab,
}) => {
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformPasskeys", ok([]));
  await page.goto("/");
  const name = page.getByRole("link", {
    name: "Rina Owner Buka passkey-mu",
  });
  await name.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/passkeys");
  await expect(page).toHaveTitle("Passkey · Lumio Console");
  await expect(heading(page, "Belum ada passkey")).toBeVisible();
  await expect(name).toHaveAttribute("aria-current", "page");
  await checkPage();

  await page.keyboard.press(tab);
  await expect(button(page, "Tambah passkey")).toBeFocused();
  await page.keyboard.press("Enter");
  const field = page.getByRole("textbox", { name: "Nama passkey" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(/ di /);
  await checkPage();
  api.answer("startPlatformPasskeyCreation", [ok(account.passkey)]);
  api.answer("createPlatformPasskey", [ok(laptopPasskey)]);
  api.answer("listPlatformPasskeys", ok([laptopPasskey, phonePasskey]));
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("rowheader", { name: laptopPasskey.name }),
  ).toBeVisible();
  await expect(page.getByText(/ sudah ditambahkan$/)).toBeVisible();
  await checkPage();

  await page.getByRole("button", { name: /Chrome di Windows/ }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  const question = page.getByRole("alertdialog", {
    name: "Hapus Chrome di Windows?",
  });
  await expect(question).toBeVisible();
  await checkPage();
  api.answer("deletePlatformPasskey", [fail(403, "E-700029")]);
  await button(page, "Hapus passkey").press("Enter");
  const signInAgain = page.getByRole("alertdialog", {
    name: "Masuk lagi dulu",
  });
  await expect(signInAgain).toBeVisible();
  await expect
    .poll(() =>
      signInAgain.evaluate((dialog) => dialog.contains(document.activeElement)),
    )
    .toBe(true);
  await checkPage();
  await page.keyboard.press("Escape");
  await expect(signInAgain).toHaveCount(0);
});

test("one's own passkeys on a small screen", async ({
  page,
  api,
  device: _device,
  checkPage,
}) => {
  await page.setViewportSize({ width: 320, height: 480 });
  api.answer("getPlatformSession", ok(session()));
  const full = Array.from({ length: 10 }, (_, index) => ({
    ...laptopPasskey,
    id: `${laptopPasskey.id.slice(0, -1)}${index}`,
    name: index === 0 ? "W".repeat(60) : laptopPasskey.name,
  }));
  api.answer("listPlatformPasskeys", ok(full));
  await page.goto("/passkeys");
  await expect(page.getByRole("rowheader")).toHaveCount(10);
  await checkPage();
  // The first move only tells the page that there is a pointer.
  await page.mouse.move(1, 1);
  await button(page, "Tambah passkey").hover();
  await expect(page.getByRole("tooltip")).toBeInViewport({ ratio: 1 });
  await checkPage();

  api.answer("listPlatformPasskeys", ok([laptopPasskey]));
  await page.reload();
  await button(page, "Tambah passkey").click();
  api.answer("startPlatformPasskeyCreation", fail(409, "E-700031"));
  await button(page, "Buat passkey").click();
  await expect(page.getByRole("alert")).toBeInViewport({ ratio: 1 });
  await checkPage();
});
