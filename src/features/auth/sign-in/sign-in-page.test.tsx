import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { hold } from "../../../testing/hold.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session } from "../../../testing/session.ts";
import { findSignInPage, findStartPage } from "../../../testing/signed-in.ts";
import { leaveSignInNotice } from "../sign-in-notice.ts";

const SESSION = "/api/platform/auth/get-session";
const SIGN_IN = "/api/platform/auth/sign-in";

const credentials = { email: "rina@example.com", password: "teh-manis-sore" };

const email = () => screen.getByRole("textbox", { name: "Email" });
const password = () => screen.getByLabelText("Kata sandi");
const appCode = () =>
  screen.getByRole("textbox", {
    name: "Kode 6 angka dari aplikasi autentikator",
  });
const recoveryCode = () =>
  screen.getByRole("textbox", { name: "Kode pemulihan" });
const submit = () => screen.getByRole("button", { name: /Masuk/ });
const button = (name: string) => screen.getByRole("button", { name });
const containing = (text: string) => expect.stringContaining(text) as string;

/** The server holds each answer to a sign-in until the test calls answer(). */
const sent = vi.fn<(body: unknown) => void>();
let answers: ((response: Response) => void)[];

async function answer(response: Response) {
  await waitFor(() => expect(answers).not.toHaveLength(0));
  answers.shift()?.(response);
}

beforeEach(() => {
  sent.mockClear();
  answers = [];
  apiServer.use(
    http.get(SESSION, () => fail(401, "E-110006")),
    http.post(SIGN_IN, async ({ request }) => {
      sent(await request.json());
      return new Promise<Response>((resolve) => answers.push(resolve));
    }),
  );
});

/** The page with the password. email-code.test.tsx has the one before it. */
async function openPage() {
  const app = renderApp("/sign-in");
  await findSignInPage();
  await app.user.click(button("Pakai kata sandi"));
  return app;
}

type User = Awaited<ReturnType<typeof openPage>>["user"];

/** Pastes, because typing every letter makes these tests slow. */
async function fillIn(user: User, field: HTMLElement, text: string) {
  await user.click(field);
  await user.paste(text);
}

async function openCodePage() {
  const app = await openPage();
  await fillIn(app.user, email(), credentials.email);
  await fillIn(app.user, password(), credentials.password);
  await app.user.click(button("Lanjut"));
  return app;
}

/** Every page opens with the focus in the field that is still empty. */
async function enter(user: User, text: string) {
  await user.paste(text);
  await user.keyboard("{Enter}");
}

test("sends nothing before the last Enter, and then all three once", async () => {
  const { user, router } = await openPage();
  // A pasted address can end with a space that the browser does not remove.
  await fillIn(user, email(), `${credentials.email}\u00a0`);
  await fillIn(user, password(), " teh manis ");
  await user.keyboard("{Enter}");
  expect(appCode()).toHaveFocus();
  expect(appCode()).toHaveAccessibleDescription(containing(credentials.email));

  // Complete with a wrong digit, which must not have been sent.
  await user.paste("482910");
  await user.keyboard("{Backspace}3{Enter}{Enter}");
  await waitFor(() => expect(sent).toHaveBeenCalled());
  expect(appCode()).toHaveAttribute("readonly");
  expect(button("Pakai kode pemulihan")).toBeDisabled();
  expect(button("Ubah email atau kata sandi")).toBeDisabled();
  await user.click(submit());
  await answer(ok(session()));

  await findStartPage();
  expect(sent.mock.calls).toEqual([
    [{ email: credentials.email, password: " teh manis ", code: "482913" }],
  ]);
  expect(router.state.location.pathname).toBe("/shops");
  // Back leaves the app and not to a sign-in form that is of no use.
  expect(router.history.length).toBe(1);
});

test("two submits before the page can show the first are sent once", async () => {
  const { user } = await openCodePage();
  await user.paste("482913");
  fireEvent.submit(appCode());
  fireEvent.submit(appCode());
  await answer(ok(session()));

  await findStartPage();
  expect(sent).toHaveBeenCalledOnce();
});

test("signs in with a recovery code, also after one was refused", async () => {
  const { user } = await openCodePage();
  await user.paste("482");
  await user.click(button("Pakai kode pemulihan"));
  expect(recoveryCode()).toHaveFocus();
  expect(recoveryCode()).toHaveValue("");

  await user.paste("7hj2k");
  await user.click(button("Pakai kode autentikator"));
  expect(appCode()).toHaveFocus();
  expect(appCode()).toHaveValue("");

  await user.click(button("Pakai kode pemulihan"));
  await enter(user, "7hj2k-m4pqr");
  await answer(fail(401, "E-700001"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Cek lagi, atau pakai kode lain.",
  );
  expect(recoveryCode()).toHaveValue("");

  await enter(user, "9XY3Z B6NTV");
  await answer(ok(session()));

  await findStartPage();
  expect(sent.mock.calls).toEqual([
    [{ ...credentials, code: "7hj2k-m4pqr" }],
    [{ ...credentials, code: "9XY3Z B6NTV" }],
  ]);
});

test("a double click changes the kind of code once, and so does a key", async () => {
  const { user } = await openCodePage();
  await user.dblClick(button("Pakai kode pemulihan"));
  await user.keyboard("7hj2k");
  expect(recoveryCode()).toHaveValue("7hj2k");

  button("Pakai kode autentikator").focus();
  await user.keyboard("{Enter}");
  expect(appCode()).toHaveFocus();
});

test("says what is missing before it sends anything, and moves the focus there", async () => {
  const { user } = await openPage();
  expect(email()).not.toHaveAttribute("aria-describedby");
  await user.click(button("Lanjut"));
  await waitFor(() => expect(email()).toHaveFocus());
  expect(email()).toHaveAccessibleDescription("Tulis email kamu.");
  expect(password()).toHaveAccessibleDescription("Tulis kata sandi kamu.");

  await fillIn(user, email(), credentials.email);
  await user.click(button("Lanjut"));
  await waitFor(() => expect(password()).toHaveFocus());

  await user.paste(credentials.password);
  await user.click(button("Lanjut"));
  await user.paste("48291");
  await user.click(submit());
  await waitFor(() => expect(appCode()).toHaveFocus());
  expect(appCode()).toHaveAccessibleDescription(
    containing("Tulis 6 angka dari aplikasi autentikator."),
  );

  await user.click(button("Pakai kode pemulihan"));
  expect(recoveryCode()).not.toHaveAttribute("aria-invalid");
  await enter(user, "482913");
  const error = "Tulis kode pemulihan lengkap, 10 huruf dan angka.";
  // A screen reader says nothing about a new error of the field that it is in,
  // so a live region speaks it.
  expect(await screen.findByRole("img", { name: error })).toBeInTheDocument();
  expect(recoveryCode()).toHaveAccessibleDescription(containing(error));
  expect(sent).not.toHaveBeenCalled();
});

test("a refusal asks for a new code, and the email stays for whoever goes back", async () => {
  const { user } = await openCodePage();
  await user.paste("482913");
  // Not Enter in the field, which has the focus then anyway.
  await user.click(submit());
  await answer(fail(401, "E-700001"));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Email, kata sandi, atau kode salah");
  expect(alert).toHaveTextContent("Coba lagi dengan kode terbaru.");
  await waitFor(() => expect(appCode()).toHaveFocus());
  expect(appCode()).toHaveValue("");
  // Nothing is marked before the next submit.
  await user.keyboard("1");
  expect(appCode()).toBeValid();
  // It sends nothing yet, so the last answer still counts.
  await user.keyboard("{Enter}");
  await waitFor(() => expect(appCode()).toBeInvalid());
  expect(screen.getByRole("alert")).toHaveTextContent("kode salah");

  await user.click(button("Ubah email atau kata sandi"));
  expect(email()).toHaveValue(credentials.email);
  expect(password()).toHaveValue("");
  expect(password()).toHaveFocus();
  await user.paste("kopi-susu-pagi");
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await enter(user, "111222");
  await answer(ok(session()));

  await findStartPage();
  expect(sent).toHaveBeenLastCalledWith({
    email: credentials.email,
    password: "kopi-susu-pagi",
    code: "111222",
  });
});

test.each([
  {
    kind: "app code",
    open: () => Promise.resolve(),
    code: "482913",
    text: "Coba lagi dengan kode terbaru. Masih gagal? Cek email dan kata sandi, atau tunggu 15 menit, lalu coba lagi.",
  },
  {
    kind: "recovery code",
    open: (user: User) => user.click(button("Pakai kode pemulihan")),
    code: "7hj2k-m4pqr",
    text: "Cek lagi, atau pakai kode lain. Masih gagal? Cek email dan kata sandi, atau tunggu 15 menit, lalu coba lagi.",
  },
])(
  "every refusal of the $kind says the same, so that none gives a lock away",
  async ({ open, code, text }) => {
    const { user } = await openCodePage();
    await open(user);

    // The API locks the account after the fifth.
    for (let count = 1; count <= 6; count += 1) {
      await enter(user, code);
      await waitFor(() => expect(sent).toHaveBeenCalledTimes(count));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      await answer(fail(401, "E-700001"));
      expect((await screen.findByRole("alert")).textContent).toBe(
        `Email, kata sandi, atau kode salah${text}`,
      );
    }
  },
);

test("too many tries block the button until the wait is over, whatever the person changes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => void vi.useRealTimers());
  const { user } = await openCodePage();
  await user.paste("482913");
  await user.click(submit());
  await answer(fail(429, "E-100007", { retryAfterSeconds: 480 }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
  );
  expect(submit()).toBeDisabled();
  expect(appCode()).toHaveValue("");
  // A disabled button loses the focus.
  expect(appCode()).toHaveFocus();

  vi.setSystemTime(Date.now() + 300_000);
  await user.click(button("Ubah email atau kata sandi"));
  await enter(user, credentials.password);
  await user.click(button("Pakai kode pemulihan"));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Coba lagi 3 menit lagi.",
  );
  expect(submit()).toBeDisabled();

  vi.setSystemTime(Date.now() + 180_000);
  await waitFor(() => expect(submit()).toBeEnabled(), { timeout: 3000 });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test.each([
  {
    name: "a busy server",
    response: () => fail(429, "E-110009"),
    text: "Server sedang sibuk. Coba lagi sebentar lagi.",
  },
  {
    name: "an outage",
    response: () => fail(503, "E-100004"),
    text: "Lumio sedang ada gangguan. Coba lagi beberapa menit lagi.",
  },
  {
    name: "a page of the proxy",
    response: () => new HttpResponse("<h1>Bad gateway</h1>", { status: 502 }),
    text: "Lumio sedang ada gangguan. Coba lagi beberapa menit lagi.",
  },
  {
    name: "no connection",
    response: () => HttpResponse.error(),
    text: "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  },
  {
    name: "a refused origin",
    response: () => fail(403, "E-110007"),
    text: "Halaman ini bermasalah. Muat ulang, lalu coba lagi.",
  },
])(
  "$name asks for the code again, which has run out by the next try",
  async ({ response, text }) => {
    const { user } = await openCodePage();
    await user.paste("482913");
    await user.click(submit());
    await answer(response());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(text);
    expect(alert).not.toHaveTextContent("15 menit");
    expect(appCode()).toHaveValue("");
    expect(appCode()).toHaveFocus();
    expect(submit()).toBeEnabled();
  },
);

test.each([
  { name: "a lost connection", response: () => HttpResponse.error() },
  {
    name: "too many tries",
    response: () => fail(429, "E-100007", { retryAfterSeconds: 480 }),
  },
])(
  "$name keeps the recovery code, which is not used up, and moves the focus there",
  async ({ response }) => {
    const { user } = await openCodePage();
    await user.click(button("Pakai kode pemulihan"));
    await user.paste("7hj2k-m4pqr");
    await user.click(submit());
    await answer(response());

    await screen.findByRole("alert");
    expect(recoveryCode()).toHaveValue("7hj2k-m4pqr");
    expect(recoveryCode()).toHaveFocus();
  },
);

test("a session of somebody else does not take the place of a refused sign-in", async () => {
  const { released, release } = hold();
  apiServer.use(
    http.get(SESSION, async () => {
      await released;
      return ok(session({ name: "Budi" }));
    }),
  );
  const { user, router, queryClient } = await openCodePage();
  await enter(user, "482913");
  await answer(fail(401, "E-700001"));
  await screen.findByRole("alert");
  release();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));

  // A whole second try, so that the page had the time to react to the session.
  await enter(user, "111222");
  await answer(fail(401, "E-700001"));

  await waitFor(() => expect(appCode()).toHaveValue(""));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/sign-in");
});

test("an answer after the person left the page signs in there, without the data of somebody else", async () => {
  const { user, router, queryClient } = await openCodePage();
  await enter(user, "482913");
  // Somebody else signed in in another tab, and this one shows it after Back.
  const budi = session({
    staffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8c01",
    name: "Budi",
  });
  apiServer.use(http.get(SESSION, () => ok(budi)));
  router.history.push("/tidak-ada");
  await screen.findByText("Budi");
  queryClient.setQueryData(["shops"], "data that Budi loaded");

  await answer(ok(session()));

  expect(await screen.findByText("Rina")).toBeInTheDocument();
  expect(queryClient.getQueryData(["shops"])).toBeUndefined();
  expect(router.state.location.pathname).toBe("/tidak-ada");
});

test("Back while the sign-in is sent opens the page there, not the start page", async () => {
  const { user, router } = await openCodePage();
  await enter(user, "482913");
  // The guard of the page still asks, so this page stays in sight.
  apiServer.use(http.get(SESSION, () => new Promise<Response>(() => {})));
  router.history.push("/tidak-ada");
  await waitFor(() =>
    expect(router.state.location.pathname).toBe("/tidak-ada"),
  );
  expect(appCode()).toBeInTheDocument();

  await answer(ok(session()));

  expect(await screen.findByText("Rina")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/tidak-ada");
});

test("a new account signs in after the set-up, also where somebody else is signed in", async () => {
  apiServer.use(http.get(SESSION, () => ok(session({ name: "Budi" }))));
  const { user, router, queryClient } = renderApp("/tidak-ada");
  await screen.findByText("Budi");
  // As the set-up ends when it has started no session.
  leaveSignInNotice(queryClient, {
    kind: "account-ready",
    email: credentials.email,
  });
  void router.navigate({ to: "/sign-in" });

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Akunmu aktif. Tunggu kode berikutnya di aplikasi autentikator, lalu masuk dengan kata sandi barumu.",
  );
  expect(email()).toHaveValue(credentials.email);
  expect(password()).toHaveFocus();
  expect(password()).toHaveAccessibleDescription(containing("Akunmu aktif."));
  await enter(user, credentials.password);
  await enter(user, "482913");
  await answer(ok(session()));

  expect(await findStartPage()).toBeInTheDocument();
  expect(sent.mock.calls).toEqual([[{ ...credentials, code: "482913" }]]);
});
