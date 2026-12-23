import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test, vi } from "vitest";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { hold } from "../../../testing/hold.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session } from "../../../testing/session.ts";
import { findStartPage } from "../../../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const SIGN_IN = "/api/platform/auth/sign-in";

const typed = {
  email: "rina@example.com",
  password: "teh-manis-sore",
  code: "482913",
};
const refusal =
  "Belum bisa masuk. Cek email, kata sandi, dan kodenya. Tiap kode hanya bisa dipakai sekali, dan kode baru muncul di aplikasi tiap 30 detik. Setelah beberapa kali gagal, akun terkunci 15 menit.";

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

async function openPage() {
  const app = renderApp("/sign-in");
  await screen.findByRole("heading", { name: "Masuk ke Lumio Console" });
  return app;
}

type User = Awaited<ReturnType<typeof openPage>>["user"];

/** Pastes, because typing every letter makes these tests slow. */
async function fillIn(user: User, field: HTMLElement, text: string) {
  await user.click(field);
  await user.paste(text);
}

async function fillInAll(user: User) {
  await fillIn(user, email(), typed.email);
  await fillIn(user, password(), typed.password);
  await fillIn(user, appCode(), typed.code);
}

test("sends what was typed once, and not before Enter", async () => {
  const { user, router } = await openPage();
  await fillInAll(user);
  // Goes on after the sixth digit, which must not have sent anything.
  await fillIn(user, password(), " dan kopi ");
  await user.keyboard("{Enter}{Enter}");
  await waitFor(() => expect(sent).toHaveBeenCalled());

  for (const field of [email(), password(), appCode()]) {
    expect(field).toHaveAttribute("readonly");
  }
  expect(button("Pakai kode pemulihan")).toBeDisabled();
  await user.click(submit());
  await answer(ok(session()));

  await findStartPage();
  expect(sent.mock.calls).toEqual([
    [{ ...typed, password: "teh-manis-sore dan kopi " }],
  ]);
  expect(router.state.location.pathname).toBe("/");
  // Back leaves the app and not to a sign-in form that is of no use.
  expect(router.history.length).toBe(1);
});

test("two submits before the page can show the first are sent once", async () => {
  const { user } = await openPage();
  await fillInAll(user);
  fireEvent.submit(password());
  fireEvent.submit(password());
  await answer(ok(session()));

  await findStartPage();
  expect(sent).toHaveBeenCalledOnce();
});

test("signs in with a recovery code, also after one was refused", async () => {
  const { user } = await openPage();
  await fillInAll(user);
  await user.click(button("Pakai kode pemulihan"));
  expect(recoveryCode()).toHaveFocus();
  expect(recoveryCode()).toHaveValue("");

  await user.click(button("Pakai kode dari aplikasi"));
  expect(appCode()).toHaveFocus();
  expect(appCode()).toHaveValue("");

  await user.click(button("Pakai kode pemulihan"));
  await user.paste("7hj2k-m4pqr");
  await user.keyboard("{Enter}");
  await answer(fail(401, "E-700001"));
  expect(await screen.findByRole("alert")).toHaveTextContent(refusal);
  expect(recoveryCode()).toHaveValue("");

  await fillIn(user, password(), typed.password);
  await fillIn(user, recoveryCode(), "9XY3Z B6NTV");
  await user.click(submit());
  await answer(ok(session()));

  await findStartPage();
  expect(sent.mock.calls).toEqual([
    [{ ...typed, code: "7hj2k-m4pqr" }],
    [{ ...typed, code: "9XY3Z B6NTV" }],
  ]);
});

test("wrong fields are not sent, and the first of them takes the focus", async () => {
  const { user } = await openPage();
  await user.click(submit());

  await waitFor(() => expect(email()).toHaveFocus());
  expect(email()).toHaveAccessibleDescription("Tulis email kamu.");
  expect(password()).toHaveAccessibleDescription("Tulis kata sandi kamu.");
  expect(appCode()).toHaveAccessibleDescription(
    "Tulis 6 angka dari aplikasi autentikator.",
  );

  await fillIn(user, email(), typed.email);
  await fillIn(user, password(), typed.password);
  await fillIn(user, appCode(), "48291");
  await user.click(submit());
  await waitFor(() => expect(appCode()).toHaveFocus());

  await user.click(button("Pakai kode pemulihan"));
  expect(recoveryCode()).not.toHaveAttribute("aria-invalid");
  await user.paste("482913");
  await user.keyboard("{Enter}");
  const error = "Tulis kode pemulihan lengkap, 10 huruf dan angka.";
  // A screen reader says nothing about a new error of the field that it is in,
  // so a live region speaks it.
  expect(await screen.findByRole("img", { name: error })).toBeInTheDocument();
  expect(recoveryCode()).toHaveAccessibleDescription(error);
  expect(sent).not.toHaveBeenCalled();
});

test.each([
  {
    name: "a refusal",
    response: () => fail(401, "E-700001"),
    text: refusal,
  },
  {
    name: "too many tries",
    response: () => fail(429, "E-100007", { retryAfterSeconds: 480 }),
    text: "Terlalu banyak percobaan. Tunggu 8 menit.",
  },
  {
    name: "a busy server",
    response: () => fail(429, "E-110009"),
    text: "Server sedang sibuk. Coba lagi sebentar.",
  },
])(
  "$name keeps the email and asks for the password and the code again",
  async ({ response, text }) => {
    const { user } = await openPage();
    await fillInAll(user);
    // Not Enter in the password field, which has the focus then anyway.
    await user.click(submit());
    await answer(response());

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    await waitFor(() => expect(password()).toHaveFocus());
    expect(email()).toHaveValue(typed.email);
    expect(password()).toHaveValue("");
    expect(appCode()).toHaveValue("");

    // Nothing is marked before the next submit.
    await user.keyboard("t");
    expect(appCode()).not.toHaveAttribute("aria-invalid");
  },
);

test.each([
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
])("$name keeps everything that was typed", async ({ response, text }) => {
  const { user } = await openPage();
  await fillInAll(user);
  await user.click(submit());
  await answer(response());

  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  expect(email()).toHaveValue(typed.email);
  expect(password()).toHaveValue(typed.password);
  expect(appCode()).toHaveValue(typed.code);
});

test("a session of somebody else does not take the place of a refused sign-in", async () => {
  const { released, release } = hold();
  apiServer.use(
    http.get(SESSION, async () => {
      await released;
      return ok(session({ name: "Budi" }));
    }),
  );
  const { user, router, queryClient } = await openPage();
  await fillInAll(user);
  await user.click(submit());
  await answer(fail(401, "E-700001"));
  await screen.findByRole("alert");
  release();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));

  // A whole second try, so that the page had the time to react to the session.
  await fillIn(user, password(), typed.password);
  await fillIn(user, appCode(), typed.code);
  await user.click(submit());
  await answer(fail(401, "E-700001"));

  expect(await screen.findByRole("alert")).toHaveTextContent(refusal);
  expect(router.state.location.pathname).toBe("/sign-in");
});

test("an answer after the person left the page signs in there, without the data of somebody else", async () => {
  const { user, router, queryClient } = await openPage();
  await fillInAll(user);
  await user.click(submit());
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
