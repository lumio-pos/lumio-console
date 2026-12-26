import { fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { getPlatformSession } from "../../../lib/api/generated/endpoints.ts";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { hold } from "../../../testing/hold.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session, signInStep } from "../../../testing/session.ts";
import { findSignInPage, findStartPage } from "../../../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const START = "/api/platform/auth/sign-in/email/start";
const CONFIRM = "/api/platform/auth/sign-in/email";
const COMPLETE = "/api/platform/auth/sign-in/second-step";

const address = "rina@example.com";
const typedCode = "7k2-m9qx b4t";

const email = () => screen.getByRole("textbox", { name: "Email" });
const emailCode = () =>
  screen.getByRole("textbox", { name: "Kode dari email" });
const appCode = () =>
  screen.getByRole("textbox", {
    name: "Kode 6 angka dari aplikasi autentikator",
  });
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const findEmailCodePage = () =>
  screen.findByRole("heading", { name: "Ketik kode dari email" });
const findAppCodePage = () =>
  screen.findByRole("heading", { name: "Ketik kode autentikator" });
const containing = (text: string) => expect.stringContaining(text) as string;

type Answer = (body: unknown) => Response | Promise<Response>;

/** Each gets the body of its request and gives the answer. */
const start = vi.fn<Answer>();
const confirm = vi.fn<Answer>();
const complete = vi.fn<Answer>();

beforeEach(() => {
  start.mockReset().mockImplementation(() => ok(null));
  confirm.mockReset().mockImplementation(() => ok(signInStep));
  complete.mockReset().mockImplementation(() => ok(session()));
  apiServer.use(
    http.get(SESSION, () => fail(401, "E-110006")),
    http.post(START, async ({ request }) => start(await request.json())),
    http.post(CONFIRM, async ({ request }) => confirm(await request.json())),
    http.post(COMPLETE, async ({ request }) => complete(await request.json())),
  );
});

type User = ReturnType<typeof renderApp>["user"];

/** Every page opens with the focus in its field. */
async function enter(user: User, text: string) {
  await user.paste(text);
  await user.keyboard("{Enter}");
}

async function openPage() {
  const app = renderApp("/sign-in");
  await findSignInPage();
  return app;
}

async function openEmailCodePage() {
  const app = await openPage();
  await enter(app.user, address);
  await findEmailCodePage();
  return app;
}

async function openAppCodePage() {
  const app = await openEmailCodePage();
  await enter(app.user, typedCode);
  await findAppCodePage();
  return app;
}

test("signs in with an email code and a code of the app, and keeps neither", async () => {
  const { user, router, queryClient } = await openPage();
  const readKept = () =>
    JSON.stringify([
      router.history.location,
      queryClient
        .getQueryCache()
        .getAll()
        .map(({ queryKey, state }) => [queryKey, state]),
      queryClient
        .getMutationCache()
        .getAll()
        .map(({ state }) => state),
      { ...localStorage },
      { ...sessionStorage },
    ]);
  const expectNothingKept = () => {
    for (const secret of [address, typedCode, "482913"]) {
      expect(readKept()).not.toContain(secret);
    }
  };

  expect(email()).toHaveFocus();
  expect(screen.queryByLabelText("Kata sandi")).not.toBeInTheDocument();
  // A pasted address can end with a space that the browser does not remove.
  await user.paste(`${address}\u00a0`);
  await user.click(button("Kirim kode"));
  await findEmailCodePage();
  expect(emailCode()).toHaveFocus();
  expect(emailCode()).toHaveAttribute("autocomplete", "one-time-code");
  expect(emailCode()).toHaveAccessibleDescription(
    `Kode berlaku 10 menit dan hanya bisa dipakai sekali. Kalau ${address} terdaftar, kodenya kami kirim ke sana. Cek juga folder spam.`,
  );
  expectNothingKept();

  await user.paste(typedCode);
  await user.click(button("Lanjut"));
  await findAppCodePage();
  expect(appCode()).toHaveFocus();
  expect(appCode()).toHaveAccessibleDescription(containing(address));
  expectNothingKept();

  await user.paste("482913");
  await user.click(button("Masuk"));
  await findStartPage();
  expect(start.mock.calls).toEqual([[{ email: address }]]);
  expect(confirm.mock.calls).toEqual([[{ email: address, code: typedCode }]]);
  expect(complete.mock.calls).toEqual([[{ code: "482913" }]]);
  // Back leaves the app and not to a sign-in form that is of no use.
  expect(router.history.length).toBe(1);
  expect(readKept()).not.toContain("482913");
});

test("signs in with a recovery code as the second step", async () => {
  const { user } = await openAppCodePage();
  await user.click(button("Pakai kode pemulihan"));
  await enter(user, "7hj2k-m4pqr");

  await findStartPage();
  expect(complete.mock.calls).toEqual([[{ code: "7hj2k-m4pqr" }]]);
});

test("the email goes along to the page with the password and back, as it is typed so far", async () => {
  const { user } = await openPage();
  await user.paste("rina@");
  await user.click(button("Pakai kata sandi"));
  expect(email()).toHaveValue("rina@");
  expect(screen.getByLabelText("Kata sandi")).toHaveFocus();
  expect(
    screen.getByText("Lupa kata sandi? Minta Owner kirim link baru."),
  ).toBeInTheDocument();

  await user.click(email());
  await user.paste("example.com");
  await user.click(button("Pakai kode email"));
  expect(screen.queryByLabelText("Kata sandi")).not.toBeInTheDocument();
  expect(email()).toHaveValue(address);
  expect(email()).toHaveFocus();
  expect(start).not.toHaveBeenCalled();
});

test("a double click goes to the other first page once", async () => {
  const { user } = await openPage();
  await user.dblClick(button("Pakai kata sandi"));
  await user.click(button("Pakai kode email"));
  await user.dblClick(button("Pakai kata sandi"));
  expect(screen.getByLabelText("Kata sandi")).toBeInTheDocument();
});

test("an email or a code that is not complete is not sent, and says so", async () => {
  const { user } = await openPage();
  await user.click(button("Kirim kode"));
  await waitFor(() => expect(email()).toHaveFocus());
  expect(email()).toHaveAccessibleDescription("Tulis email kamu.");
  expect(start).not.toHaveBeenCalled();
  await enter(user, address);
  await findEmailCodePage();

  await user.paste("7K2-M9QX-B4");
  await user.click(button("Lanjut"));
  await waitFor(() => expect(emailCode()).toHaveFocus());
  expect(emailCode()).toHaveAccessibleDescription(
    containing("Tulis kode dari email lengkap, 10 huruf dan angka."),
  );
  expect(confirm).not.toHaveBeenCalled();
});

test("one request runs at a time on every page", async () => {
  const waits = [hold(), hold(), hold()] as const;
  start.mockImplementation(async () => {
    await waits[0].released;
    return ok(null);
  });
  confirm.mockImplementation(async () => {
    await waits[1].released;
    return ok(signInStep);
  });
  const { user } = await openPage();

  await user.paste(address);
  fireEvent.submit(email());
  fireEvent.submit(email());
  await waitFor(() => expect(start).toHaveBeenCalled());
  expect(email()).toHaveAttribute("readonly");
  expect(button("Pakai kata sandi")).toBeDisabled();
  waits[0].release();
  await findEmailCodePage();

  await user.paste(typedCode);
  fireEvent.submit(emailCode());
  fireEvent.submit(emailCode());
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  expect(emailCode()).toHaveAttribute("readonly");
  expect(button("Kirim lagi")).toBeDisabled();
  expect(button("Ubah email")).toBeDisabled();
  waits[1].release();
  await findAppCodePage();
  expect(start).toHaveBeenCalledOnce();
  expect(confirm).toHaveBeenCalledOnce();

  await user.click(button("Ubah email"));
  await user.keyboard("{Enter}");
  await findEmailCodePage();
  start.mockImplementation(async () => {
    await waits[2].released;
    return ok(null);
  });
  await user.paste(typedCode);
  await user.dblClick(button("Kirim lagi"));
  await waitFor(() => expect(start).toHaveBeenCalledTimes(3));
  fireEvent.submit(emailCode());
  expect(button("Lanjut")).toBeDisabled();
  expect(button("Ubah email")).toBeDisabled();
  waits[2].release();
  await screen.findByRole("alert");
  expect(start).toHaveBeenCalledTimes(3);
  expect(confirm).toHaveBeenCalledOnce();
});

test("a code that is asked for again keeps what is typed, and the page says when one comes", async () => {
  const { user } = await openEmailCodePage();
  await user.paste("7K2");
  await user.click(button("Kirim lagi"));

  const alert = await screen.findByRole("alert");
  const text =
    "Kode baru dikirim kalau yang terakhir sudah lebih dari 5 menit. Kalau belum, pakai kode yang terakhir.";
  expect(alert.textContent).toBe(text);
  await waitFor(() => expect(emailCode()).toHaveFocus());
  expect(emailCode()).toHaveValue("7K2");
  expect(emailCode()).toHaveAccessibleDescription(containing(text));
  expect(start.mock.calls).toEqual([
    [{ email: address }],
    [{ email: address }],
  ]);

  await enter(user, "-M9QX-B4T");
  await findAppCodePage();
});

test("a refused email code says so without a word about the address, and the next one goes through", async () => {
  confirm.mockImplementationOnce(() => fail(401, "E-700001"));
  const { user } = await openEmailCodePage();
  await user.paste(typedCode);
  await user.click(button("Lanjut"));

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Kode salah atau sudah tidak berlakuCek lagi kode di email terbaru dan alamat emailmu, atau minta kode baru.",
  );
  await waitFor(() => expect(emailCode()).toHaveFocus());
  expect(emailCode()).toHaveValue("");
  expect(emailCode()).toHaveAccessibleDescription(
    containing("Kode salah atau sudah tidak berlaku"),
  );

  await enter(user, "B4T-7K2M-9QX");
  await findAppCodePage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test.each([
  {
    kind: "app code",
    open: () => Promise.resolve(),
    code: "482913",
    text: "Kode autentikator salahCoba lagi dengan kode terbaru. Masih gagal? Tunggu 15 menit, lalu coba lagi.",
  },
  {
    kind: "recovery code",
    open: (user: User) => user.click(button("Pakai kode pemulihan")),
    code: "7hj2k-m4pqr",
    text: "Kode pemulihan salahCek lagi, atau pakai kode lain. Masih gagal? Tunggu 15 menit, lalu coba lagi.",
  },
])(
  "a refused $kind can be tried again where the person is",
  async ({ open, code, text }) => {
    complete.mockImplementationOnce(() => fail(401, "E-700001"));
    const { user } = await openAppCodePage();
    await open(user);
    await enter(user, code);
    expect((await screen.findByRole("alert")).textContent).toBe(text);

    await enter(user, code);
    await findStartPage();
    expect(confirm).toHaveBeenCalledOnce();
  },
);

test("a second step that comes too late starts again with the same email", async () => {
  complete.mockImplementationOnce(() => fail(401, "E-700026"));
  const { user } = await openAppCodePage();
  await enter(user, "482913");

  await findSignInPage();
  const text = "Waktu untuk masuk habis. Minta kode baru untuk mulai lagi.";
  expect(screen.getByRole("alert").textContent).toBe(text);
  expect(email()).toHaveValue(address);
  expect(email()).toHaveFocus();
  expect(email()).toHaveAccessibleDescription(text);

  await user.keyboard("{Enter}");
  await findEmailCodePage();
  await user.click(button("Ubah email"));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("a second step whose answer was lost opens the console at the next try", async () => {
  complete.mockImplementationOnce(() => HttpResponse.error());
  complete.mockImplementationOnce(() => fail(401, "E-700026"));
  const { user } = await openAppCodePage();
  await enter(user, "482913");
  await screen.findByRole("alert");

  apiServer.use(http.get(SESSION, () => ok(session())));
  await enter(user, "111222");

  await findStartPage();
});

test("a second step that comes too late does not open the session of somebody else", async () => {
  complete.mockImplementationOnce(() => fail(401, "E-700026"));
  const { user, router } = await openAppCodePage();
  const budi = session({ name: "Budi", email: "budi@example.com" });
  apiServer.use(http.get(SESSION, () => ok(budi)));
  await enter(user, "482913");

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Waktu untuk masuk habis.",
  );
  expect(router.state.location.pathname).toBe("/sign-in");

  const tokens: (string | null)[] = [];
  apiServer.use(
    http.post(START, ({ request }) => {
      tokens.push(request.headers.get("x-csrf-token"));
      return ok(null);
    }),
  );
  await user.keyboard("{Enter}");
  await findEmailCodePage();
  expect(tokens).toEqual([null]);
});

test("without an authenticator the page asks for no code of one", async () => {
  confirm.mockImplementationOnce(() =>
    ok({ ...signInStep, hasAuthenticator: false }),
  );
  const { user } = await openEmailCodePage();
  await enter(user, typedCode);

  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Akunmu belum punya autentikator, jadi belum bisa masuk di sini. Minta Owner kirim link baru.",
  );
  expect(email()).toHaveValue(address);
});

test("too many tries block every page until the wait is over", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => void vi.useRealTimers());
  const tooMany = () => fail(429, "E-100007", { retryAfterSeconds: 480 });
  confirm.mockImplementationOnce(tooMany);
  const { user } = await openEmailCodePage();
  await user.paste(typedCode);
  await user.click(button("Lanjut"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
  );
  expect(button("Lanjut")).toBeDisabled();
  expect(button("Kirim lagi")).toBeDisabled();
  // A disabled button loses the focus. The code is not used up.
  expect(emailCode()).toHaveFocus();
  expect(emailCode()).toHaveValue(typedCode);

  await user.click(button("Ubah email"));
  expect(screen.getByRole("alert")).toHaveTextContent("8 menit lagi.");
  expect(button("Kirim kode")).toBeDisabled();
  await user.click(button("Pakai kata sandi"));
  await user.click(button("Pakai kode email"));
  expect(button("Kirim kode")).toBeDisabled();

  vi.setSystemTime(Date.now() + 480_000);
  await waitFor(() => expect(button("Kirim kode")).toBeEnabled(), {
    timeout: 3000,
  });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  start.mockImplementationOnce(tooMany);
  await user.click(button("Kirim kode"));
  await screen.findByRole("alert");
  expect(button("Kirim kode")).toBeDisabled();
  expect(email()).toHaveFocus();
});

test("a lost connection keeps what is typed on every page", async () => {
  const offline = "Tidak bisa terhubung ke Lumio.";
  start.mockImplementationOnce(() => HttpResponse.error());
  confirm.mockImplementationOnce(() => HttpResponse.error());
  const { user } = await openPage();
  await enter(user, address);
  expect(await screen.findByRole("alert")).toHaveTextContent(offline);
  expect(email()).toHaveValue(address);
  await user.click(button("Kirim kode"));

  await findEmailCodePage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await enter(user, typedCode);
  expect(await screen.findByRole("alert")).toHaveTextContent(offline);
  expect(emailCode()).toHaveValue(typedCode);
  await user.click(button("Lanjut"));
  await findAppCodePage();
});

test("after the end of a session the email code leads back to the page from before", async () => {
  apiServer.use(http.get(SESSION, () => ok(session())));
  const { user, router } = renderApp("/toko/7?halaman=2");
  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  apiServer.use(http.get(SESSION, () => fail(401, "E-110006")));
  await expect(getPlatformSession()).rejects.toThrow();
  await findSignInPage();
  expect(email()).toHaveAccessibleDescription(
    "Sesimu berakhir. Masuk lagi untuk lanjut.",
  );

  await enter(user, address);
  await findEmailCodePage();
  await enter(user, typedCode);
  await findAppCodePage();
  await enter(user, "482913");

  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  expect(router.state.location.href).toBe("/toko/7?halaman=2");
  expect(router.history.length).toBe(1);
});

test("a session of somebody else does not take the place of a refused email code", async () => {
  const { released, release } = hold();
  apiServer.use(
    http.get(SESSION, async () => {
      await released;
      return ok(session({ name: "Budi" }));
    }),
  );
  confirm.mockImplementation(() => fail(401, "E-700001"));
  const { user, router, queryClient } = await openEmailCodePage();
  await enter(user, typedCode);
  await screen.findByRole("alert");
  release();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));

  // A whole second try, so that the page had the time to react to the session.
  await enter(user, typedCode);
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/sign-in");
});

test("an answer to the email code changes nothing after the person left", async () => {
  const { released, release } = hold();
  confirm.mockImplementation(async () => {
    await released;
    return ok(signInStep);
  });
  const { user, router } = await openEmailCodePage();
  await enter(user, typedCode);
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  apiServer.use(http.get(SESSION, () => ok(session({ name: "Budi" }))));
  router.history.push("/tidak-ada");
  await screen.findByText("Budi");

  release();
  await waitFor(() => expect(confirm).toHaveResolved());

  expect(screen.getByText("Budi")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/tidak-ada");
});
