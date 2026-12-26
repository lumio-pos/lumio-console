import { screen, waitFor } from "@testing-library/react";
import { focusManager } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import {
  closedDialog,
  openDialog,
  stubPasskeys,
  usedCredential,
} from "../../../testing/passkeys.ts";
import { readKept } from "../../../testing/read-kept.ts";
import { session, signInStep } from "../../../testing/session.ts";
import {
  appCode,
  button,
  email,
  enter,
  findEmailCodePage,
  findSignInPage,
  findStartPage,
  openSignInPage,
} from "../../../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const START = "/api/platform/auth/sign-in/passkey/start";
const COMPLETE = "/api/platform/auth/sign-in/passkey";
const SECOND_STEP = "/api/platform/auth/sign-in/second-step";

const incomplete =
  "Masuk dengan passkey belum selesaiCoba lagi, atau pakai cara lain.";
const refused = "Passkey ini tidak bisa dipakai";

type Answer = (body?: unknown) => Response | Promise<Response>;
const start = vi.fn<Answer>();
const complete = vi.fn<Answer>();
let device: ReturnType<typeof stubPasskeys>;

beforeEach(() => {
  let count = 0;
  start.mockReset().mockImplementation(() => {
    count += 1;
    return ok({ publicKey: { challenge: `challenge ${count}` } });
  });
  complete.mockReset().mockImplementation(() => ok(session()));
  apiServer.use(
    http.get(SESSION, () => fail(401, "E-110006")),
    http.post(START, () => start()),
    http.post(COMPLETE, async ({ request }) => complete(await request.json())),
  );
  device = stubPasskeys();
});

const buttons = () =>
  screen.getAllByRole("button").map(({ textContent }) => textContent);
const askedChallenges = () =>
  device.get.mock.calls.map(([{ publicKey }]) => publicKey.challenge);

/** The API says after the code of the email which second steps there are. */
async function openSecondStep(
  step: Partial<typeof signInStep>,
  heading: string,
) {
  apiServer.use(
    http.post("/api/platform/auth/sign-in/email/start", () => ok(null)),
    http.post("/api/platform/auth/sign-in/email", () =>
      ok({ ...signInStep, ...step }),
    ),
  );
  const app = await openSignInPage();
  await enter(app.user, "rina@example.com");
  await findEmailCodePage();
  await enter(app.user, "7K2-M9QX-B4T");
  await screen.findByRole("heading", { name: heading });
  return app;
}

test("a passkey signs in by itself, with a challenge that is asked for at the click", async () => {
  const { user, router, queryClient } = await openSignInPage();
  expect(buttons()).toEqual([
    "Kirim kode",
    "Masuk dengan Google",
    "Masuk dengan passkey",
  ]);
  expect(start).not.toHaveBeenCalled();

  await user.dblClick(button("Masuk dengan passkey"));
  await findStartPage();
  expect(start).toHaveBeenCalledOnce();
  expect(askedChallenges()).toEqual(["challenge 1"]);
  expect(complete.mock.calls).toEqual([[{ credential: usedCredential }]]);
  expect(router.history.length).toBe(1);
  expect(readKept({ router, queryClient })).not.toContain("challenge");
});

test("the passkey stands alone under the divider while Google is off", async () => {
  apiServer.use(
    http.get("/api/platform/auth/sign-in/methods", () =>
      ok({ google: false, apple: false }),
    ),
  );
  await openSignInPage();
  expect(screen.getByText("atau")).toBeInTheDocument();
  expect(buttons()).toEqual(["Kirim kode", "Masuk dengan passkey"]);
});

test("a browser without passkeys does not offer them", async () => {
  vi.unstubAllGlobals();
  await openSignInPage();
  expect(buttons()).toEqual(["Kirim kode", "Masuk dengan Google"]);
});

test("a dialog that was closed says so, and the next try has a new challenge", async () => {
  device.get.mockRejectedValueOnce(closedDialog());
  const { user } = await openSignInPage();
  await user.click(button("Masuk dengan passkey"));

  expect(await screen.findByRole("alert")).toHaveTextContent(incomplete);
  await waitFor(() => expect(email()).toHaveFocus());
  expect(email()).toHaveAccessibleDescription(
    "Masuk dengan passkey belum selesai Coba lagi, atau pakai cara lain.",
  );
  expect(complete).not.toHaveBeenCalled();

  await user.click(button("Masuk dengan passkey"));
  await findStartPage();
  expect(askedChallenges()).toEqual(["challenge 1", "challenge 2"]);
});

test.each<{ name: string; answer: Answer; message: string }>([
  {
    name: "a passkey that nobody has",
    answer: () => fail(401, "E-700001"),
    message: `${refused}Pakai passkey lain, atau masuk dengan kode email.`,
  },
  {
    name: "a sign-in that is over",
    answer: () => fail(401, "E-700026"),
    message: "Waktu untuk masuk habis.",
  },
  {
    name: "no connection",
    answer: () => HttpResponse.error(),
    message: "Tidak bisa terhubung ke Lumio.",
  },
])("$name says what to do on the first page", async ({ answer, message }) => {
  complete.mockImplementationOnce(answer);
  const { user } = await openSignInPage();
  await user.click(button("Masuk dengan passkey"));

  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  await waitFor(() => expect(email()).toHaveFocus());
  await user.click(button("Masuk dengan passkey"));
  await findStartPage();
});

test("too many tries block every way in until the wait is over", async () => {
  start.mockImplementationOnce(() =>
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  const { user } = await openSignInPage();
  await user.click(button("Masuk dengan passkey"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Coba lagi 8 menit lagi.",
  );
  for (const one of screen.getAllByRole("button")) expect(one).toBeDisabled();
  expect(device.get).not.toHaveBeenCalled();
});

test("an open dialog locks the page, and a sign-in in another tab ends it", async () => {
  device.get.mockImplementation(openDialog);
  const { user } = await openSignInPage();
  await user.click(button("Masuk dengan passkey"));
  await waitFor(() => expect(device.get).toHaveBeenCalled());
  expect(email()).toHaveAttribute("readonly");
  expect(button("Kirim kode")).toBeDisabled();
  expect(button("Masuk dengan Google")).toBeDisabled();

  apiServer.use(http.get(SESSION, () => ok(session())));
  onTestFinished(() => focusManager.setFocused(undefined));
  focusManager.setFocused(false);
  focusManager.setFocused(true);

  await findStartPage();
  expect(device.get.mock.calls[0]?.[0].signal.aborted).toBe(true);
  expect(complete).not.toHaveBeenCalled();
});

test("the second step offers the app and the passkey, and a closed dialog leaves the app", async () => {
  apiServer.use(http.post(SECOND_STEP, () => ok(session())));
  device.get.mockRejectedValueOnce(closedDialog());
  const { user } = await openSecondStep(
    { hasPasskey: true },
    "Ketik kode autentikator",
  );
  expect(buttons()).toEqual([
    "Masuk",
    "Pakai passkey",
    "Pakai kode pemulihan",
    "Ubah email",
  ]);
  await user.click(button("Pakai passkey"));

  expect(await screen.findByRole("alert")).toHaveTextContent(incomplete);
  await waitFor(() => expect(appCode()).toHaveFocus());
  expect(appCode()).toHaveAccessibleDescription(
    "Masuk dengan passkey belum selesai Coba lagi, atau pakai cara lain.",
  );
  expect(appCode()).toBeValid();

  await enter(user, "482913");
  await findStartPage();
});

test("a wrong code takes the message about the passkey away", async () => {
  apiServer.use(http.post(SECOND_STEP, () => fail(401, "E-700001")));
  complete.mockImplementationOnce(() => fail(401, "E-700001"));
  const { user } = await openSecondStep(
    { hasPasskey: true },
    "Ketik kode autentikator",
  );
  await user.click(button("Pakai passkey"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    `${refused}Pakai passkey lain, atau ketik kode autentikator.`,
  );

  await enter(user, "482913");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Kode autentikator salah",
    ),
  );

  await user.click(button("Pakai passkey"));
  await findStartPage();
});

test("without the app the second step is the passkey alone", async () => {
  complete.mockImplementationOnce(() => fail(401, "E-700001"));
  const { user } = await openSecondStep(
    { hasAuthenticator: false, hasPasskey: true },
    "Lanjut dengan passkey",
  );
  expect(buttons()).toEqual(["Pakai passkey", "Ubah email"]);
  await user.click(button("Pakai passkey"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    `${refused}Pakai passkey lain, atau minta Owner kirim link baru.`,
  );

  await user.click(button("Pakai passkey"));
  await findStartPage();
});

test("a wait on the page with the passkey goes on after the way back", async () => {
  start.mockImplementationOnce(() =>
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  const { user } = await openSecondStep(
    { hasAuthenticator: false, hasPasskey: true },
    "Lanjut dengan passkey",
  );
  await user.click(button("Pakai passkey"));
  await screen.findByRole("alert");
  await user.click(button("Ubah email"));

  await findSignInPage();
  expect(email()).toHaveValue("rina@example.com");
  expect(button("Masuk dengan passkey")).toBeDisabled();
});

test.each([
  {
    hasAuthenticator: true,
    heading: "Ketik kode autentikator",
    shown: ["Masuk", "Pakai kode pemulihan", "Ubah email"],
  },
  {
    hasAuthenticator: false,
    heading: "Masuk ke Console",
    shown: ["Kirim kode", "Masuk dengan Google"],
    message: "Browser ini tidak bisa memakai passkey.",
  },
])(
  "a browser without passkeys leads to $heading for a person who has one",
  async ({ hasAuthenticator, heading, shown, message }) => {
    vi.unstubAllGlobals();
    await openSecondStep({ hasAuthenticator, hasPasskey: true }, heading);
    expect(buttons()).toEqual(shown);
    if (message) {
      expect(screen.getByRole("alert")).toHaveTextContent(message);
    }
  },
);
