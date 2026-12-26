import {
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { QRCodeSVG } from "qrcode.react";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import {
  account,
  recoveryCodes,
  setupToken as token,
} from "../../../testing/account-setup.ts";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session } from "../../../testing/session.ts";
import { findSignInPage, findStartPage } from "../../../testing/signed-in.ts";

const START = "/api/platform/auth/setup/start";
const COMPLETE = "/api/platform/auth/setup";

const link = `/setup#token=${token}`;

const typed = { password: "teh-manis-sore", code: "482913" };

/** Each gets the body of its request and gives the answer. */
const start = vi.fn<(body: unknown) => Response>();
const complete = vi.fn<(body: unknown) => Response>();

beforeEach(() => {
  start.mockReset().mockImplementation(() => ok(account));
  complete.mockReset().mockImplementation(() => ok({ recoveryCodes }));
  apiServer.use(
    http.post(START, async ({ request }) => start(await request.json())),
    http.post(COMPLETE, async ({ request }) => complete(await request.json())),
  );
  answerSession(() => fail(401, "E-110006"));
});

/** The session that the set-up starts. */
const newSession = session({ email: account.email });

function answerSession(answer: () => Response) {
  apiServer.use(http.get("/api/platform/auth/get-session", answer));
}

const heading = (name: string) => screen.findByRole("heading", { name });
const findPasswordPage = () => heading("Aktifkan akunmu");
const findAuthenticatorPage = () => heading("Hubungkan autentikator");
const findCodesPage = () => heading("Simpan kode pemulihan");
const findDeadLink = () => heading("Link ini tidak berlaku lagi");

const password = () => screen.getByLabelText("Buat kata sandi");
const code = () =>
  screen.getByRole("textbox", { name: "2. Ketik kode 6 angka dari aplikasi" });
const qrCode = () =>
  screen.getByRole("img", { name: "Kode QR untuk aplikasi autentikator" });
const button = (name: string) => screen.getByRole("button", { name });
const checkbox = () => screen.getByRole("checkbox");
const containing = (text: string) => expect.stringContaining(text) as string;

type User = ReturnType<typeof renderApp>["user"];

/** Every page opens with the focus in its field. */
async function enter(user: User, text: string) {
  await user.paste(text);
  await user.keyboard("{Enter}");
}

async function openAuthenticatorPage() {
  const app = renderApp(link);
  await findPasswordPage();
  await enter(app.user, typed.password);
  await findAuthenticatorPage();
  return app;
}

async function openCodesPage() {
  const app = await openAuthenticatorPage();
  await enter(app.user, typed.code);
  await findCodesPage();
  return app;
}

/** What TanStack Query takes as a reason to ask again. */
function comeBackToPage() {
  for (const event of ["visibilitychange", "offline", "online"]) {
    window.dispatchEvent(new Event(event));
  }
}

/** The black squares of a QR code, as the path that draws them. */
function squares(container: Element) {
  return container.querySelector("path:last-of-type")?.getAttribute("d");
}

test("leads from the link into the console and leaves no secret behind", async () => {
  const { user, router, queryClient } = renderApp(link);
  await findPasswordPage();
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
  expect(readKept()).not.toContain(token);
  expect(router.state.location.href).toBe("/setup/account");
  expect(password()).toHaveFocus();
  expect(password()).toHaveAccessibleDescription(containing(account.email));
  await enter(user, typed.password);
  await findAuthenticatorPage();
  expect(complete).not.toHaveBeenCalled();
  await user.paste(typed.code);
  // The server refuses a second try, which would hide the codes of the first.
  fireEvent.submit(code());
  fireEvent.submit(code());
  await findCodesPage();
  expect(
    screen.getAllByRole("listitem").map(({ textContent }) => textContent),
  ).toEqual(recoveryCodes);

  await waitFor(() => expect(readKept()).not.toContain(account.secret));
  for (const secret of [typed.password, ...recoveryCodes]) {
    expect(readKept()).not.toContain(secret);
  }

  await user.click(checkbox());
  answerSession(() => ok(newSession));
  await user.click(button("Masuk ke Console"));
  await findStartPage();
  expect(router.state.location.pathname).toBe("/shops");
  // Back must not lead to the link.
  expect(router.history.length).toBe(1);
  expect(readKept()).not.toContain(token);
  expect(start.mock.calls).toEqual([[{ token }]]);
  expect(complete.mock.calls).toEqual([[{ token, ...typed }]]);
});

test("asks for one secret only, because a second one makes the scan worthless", async () => {
  configure({ reactStrictMode: true });
  onTestFinished(() => configure({ reactStrictMode: false }));
  const { user } = await openAuthenticatorPage();

  comeBackToPage();
  await user.click(button("Ubah kata sandi"));
  await findPasswordPage();
  // Whoever finds the page open must not read it.
  expect(password()).toHaveValue("");
  await enter(user, "kopi-susu-pagi");
  await findAuthenticatorPage();
  await enter(user, typed.code);
  await findCodesPage();

  expect(start).toHaveBeenCalledOnce();
  expect(complete.mock.calls).toEqual([
    [{ token, password: "kopi-susu-pagi", code: typed.code }],
  ]);
});

test("shows the secret as a QR code and as text, and copies the text", async () => {
  const { user } = await openAuthenticatorPage();
  // The focus is past the scan, so the field has to name it.
  expect(code()).toHaveAccessibleDescription(
    containing("1. Pindai dengan aplikasi autentikator"),
  );

  const address =
    "otpauth://totp/Lumio%20Console:rina%2Bkonsol%40example.com?secret=MGOK2N4KSUI5SV7OIODDF64ZAHZ32B6L&issuer=Lumio%20Console";
  const expected = render(<QRCodeSVG value={address} marginSize={4} />);
  expect(squares(expected.container)).toBeTruthy();
  expect(squares(qrCode())).toBe(squares(expected.container));

  expect(
    screen.getByText("MGOK 2N4K SUI5 SV7O IODD F64Z AHZ3 2B6L"),
  ).toBeInTheDocument();
  await user.click(button("Salin kunci"));
  expect(await screen.findByText("Tersalin.")).toBeInTheDocument();
  expect(await navigator.clipboard.readText()).toBe(account.secret);
});

test.each(["/setup", "/setup#token=abc", `${link}0`, "/setup/account"])(
  "%s has no link to use, says to open it again and sends nothing",
  async (url) => {
    const { router } = renderApp(url);

    await heading("Buka lagi link aktivasimu");
    expect(
      screen.getByText(/hanya bisa dibuka dari link yang dikirim Owner/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ke halaman masuk" }),
    ).toBeInTheDocument();
    expect(router.state.location.href).toBe("/setup/account");
    expect(start).not.toHaveBeenCalled();
  },
);

test("a link that the server refuses at the start is dead", async () => {
  start.mockImplementationOnce(() => fail(400, "E-700002"));
  renderApp(link);

  await findDeadLink();
  expect(
    screen.getByText(/Minta Owner mengirim link baru/),
  ).toBeInTheDocument();
});

test("a lost answer can be asked for again, and the dead link after it leads to the sign-in", async () => {
  complete.mockImplementationOnce(() => HttpResponse.error());
  const { user, router } = await openAuthenticatorPage();
  await enter(user, typed.code);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tidak bisa terhubung ke Lumio.",
  );

  // The first try used up the link.
  complete.mockImplementationOnce(() => fail(400, "E-700002"));
  await user.click(button("Aktifkan akun"));
  await findDeadLink();
  expect(complete.mock.calls).toEqual([
    [{ token, ...typed }],
    [{ token, ...typed }],
  ]);

  await user.click(screen.getByRole("link", { name: "Ke halaman masuk" }));
  await findSignInPage();
  // Back must not lead to the dead link.
  expect(router.history.length).toBe(1);
});

test("a secret that did not arrive waits for the person to ask again", async () => {
  start.mockImplementationOnce(() => HttpResponse.error());
  const { user, queryClient } = renderApp(link);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tidak bisa terhubung ke Lumio.",
  );
  comeBackToPage();
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(start).toHaveBeenCalledOnce();

  await user.click(button("Coba lagi"));

  await findPasswordPage();
  expect(start).toHaveBeenCalledTimes(2);
});

test("too many opened links block the next try until the wait is over", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => void vi.useRealTimers());
  start.mockImplementationOnce(() =>
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  const { user } = renderApp(link);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Coba lagi 8 menit lagi.",
  );
  expect(button("Coba lagi")).toBeDisabled();

  vi.setSystemTime(Date.now() + 480_000);
  await waitFor(() => expect(button("Coba lagi")).toBeEnabled(), {
    timeout: 3000,
  });
  await user.click(button("Coba lagi"));

  await findPasswordPage();
  expect(start).toHaveBeenCalledTimes(2);
});

test.each([
  [429, "E-110009", "Server sedang sibuk."],
  [503, "E-100004", "Lumio sedang ada gangguan."],
] as const)(
  "a set-up that fails with %i %s keeps the code for the next try",
  async (status, errorCode, message) => {
    complete.mockImplementationOnce(() => fail(status, errorCode));
    const { user } = await openAuthenticatorPage();
    await enter(user, typed.code);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(code()).toHaveValue(typed.code);

    await user.click(button("Aktifkan akun"));

    await findCodesPage();
    expect(complete).toHaveBeenCalledTimes(2);
  },
);

test("a wrong code stays to be read, and the next one goes out with the same password", async () => {
  complete.mockImplementationOnce(() => fail(400, "E-700003"));
  const { user } = await openAuthenticatorPage();
  await user.paste("482190");
  await user.click(button("Aktifkan akun"));

  await waitFor(() => expect(code()).toHaveFocus());
  expect(code()).toHaveValue("482190");
  expect(code()).toBeInvalid();
  expect(code()).toHaveAccessibleDescription(
    "Kode salah. Ketik kode terbaru dari QR di atas. Masih ditolak? Buka lagi link aktivasimu, lalu pindai QR yang baru.",
  );
  await user.keyboard("1");
  expect(code()).toHaveValue("1");
  expect(code()).toBeValid();

  await enter(user, "117204");
  await findCodesPage();
  expect(complete).toHaveBeenLastCalledWith({
    token,
    password: typed.password,
    code: "117204",
  });
});

test("an incomplete code is not sent and says what is missing", async () => {
  const { user } = await openAuthenticatorPage();
  await user.paste("48219");
  await user.click(button("Aktifkan akun"));

  await waitFor(() => expect(code()).toHaveFocus());
  expect(code()).toHaveAccessibleDescription(containing("Tulis 6 angka"));
  expect(complete).not.toHaveBeenCalled();
});

test("a password that is too short goes nowhere, and one that the server refuses comes back", async () => {
  const { user } = renderApp(link);
  await findPasswordPage();
  await user.paste("teh-man");
  await user.click(button("Lanjut"));
  await waitFor(() => expect(password()).toHaveFocus());
  expect(password()).toHaveAccessibleDescription(
    containing("Minimal 8 karakter."),
  );

  await enter(user, "is");
  await findAuthenticatorPage();
  complete.mockImplementationOnce(() => fail(400, "E-110002"));
  await enter(user, typed.code);
  await findPasswordPage();
  expect(password()).toHaveFocus();
  expect(password()).toHaveValue("");
  expect(password()).toHaveAccessibleDescription(
    containing("Kata sandi harus 8 sampai 128 karakter."),
  );

  await user.paste(typed.password);
  expect(password()).toBeValid();
  await user.keyboard("{Enter}");
  await findAuthenticatorPage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await enter(user, typed.code);
  await findCodesPage();
  expect(complete).toHaveBeenLastCalledWith({ token, ...typed });
});

test("too many tries block the button until the wait is over, whatever the person changes", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => void vi.useRealTimers());
  complete.mockImplementationOnce(() =>
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  const { user } = await openAuthenticatorPage();
  await user.paste(typed.code);
  await user.click(button("Aktifkan akun"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Coba lagi 8 menit lagi.",
  );
  // A disabled button loses the focus.
  expect(code()).toHaveFocus();
  expect(code()).toHaveValue("");

  await user.click(button("Ubah kata sandi"));
  await findPasswordPage();
  await enter(user, typed.password);
  await findAuthenticatorPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Coba lagi 8 menit lagi.",
  );
  expect(button("Aktifkan akun")).toBeDisabled();

  vi.setSystemTime(Date.now() + 480_000);
  await waitFor(() => expect(button("Aktifkan akun")).toBeEnabled(), {
    timeout: 3000,
  });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("the way on stays closed until the person has ticked that the codes are stored", async () => {
  const { user } = await openCodesPage();
  expect(button("Masuk ke Console")).toBeDisabled();

  await user.click(checkbox());
  expect(button("Masuk ke Console")).toBeEnabled();

  await user.click(checkbox());
  expect(button("Masuk ke Console")).toBeDisabled();
});

test("copies the codes one per line, and says when that fails", async () => {
  const { user } = await openCodesPage();
  await user.click(button("Salin semua kode"));
  expect(await screen.findByText("Tersalin.")).toBeInTheDocument();
  expect(await navigator.clipboard.readText()).toBe(recoveryCodes.join("\n"));

  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(
    new DOMException("Not allowed", "NotAllowedError"),
  );
  await user.click(button("Salin semua kode"));
  expect(
    await screen.findByText(/Tidak bisa menyalin. Pilih teksnya/),
  ).toBeInTheDocument();
  expect(screen.queryByText("Tersalin.")).not.toBeInTheDocument();
});

test("keeps the codes on a page that the browser has translated", async () => {
  const { user } = await openCodesPage();
  await user.click(button("Salin semua kode"));
  // A translator puts each text into elements of its own.
  const text = (await screen.findByText("Tersalin.")).firstChild!;
  const font = document.createElement("font");
  text.parentNode!.insertBefore(font, text);
  font.append(text);

  await user.click(button("Salin semua kode"));

  expect(await screen.findByText("Tersalin.")).toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(recoveryCodes.length);
});

async function leaveCodesPage() {
  const app = await openCodesPage();
  await app.user.click(checkbox());
  await app.user.click(button("Masuk ke Console"));
  return app;
}

test("a write after the set-up carries the token of its session, and a sign-out leaves no notice", async () => {
  const csrfToken = "c".repeat(64);
  const signOut = vi.fn<(token: string | null) => void>();
  answerSession(() => ok({ ...newSession, csrfToken }));
  apiServer.use(
    http.post("/api/platform/auth/sign-out", ({ request }) => {
      signOut(request.headers.get("x-csrf-token"));
      return ok(null);
    }),
  );
  const { user } = await leaveCodesPage();
  await findStartPage();
  answerSession(() => fail(401, "E-110006"));

  await user.click(button("Keluar"));

  await findSignInPage();
  expect(signOut.mock.calls).toEqual([[csrfToken]]);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("");
});

test.each([
  { name: "no session", answer: () => fail(401, "E-110006") },
  {
    name: "only a session of somebody else",
    answer: () => ok(session({ name: "Budi", email: "budi@example.com" })),
  },
])(
  "with $name the set-up leads to the sign-in with the new password",
  async ({ answer }) => {
    answerSession(answer);
    const { router, queryClient } = await leaveCodesPage();

    await findSignInPage();
    expect(screen.getByRole("alert")).toHaveTextContent("Akunmu aktif.");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(
      account.email,
    );
    expect(screen.getByLabelText("Kata sandi")).toHaveFocus();
    expect(router.history.length).toBe(1);
    const cached = queryClient.getQueryCache().getAll();
    expect(cached.flatMap(({ state }) => state.data ?? [])).toEqual([]);
  },
);

test("a check of the new session that got no answer can be done again", async () => {
  vi.mocked(console.error).mockImplementation(() => {});
  answerSession(() => HttpResponse.error());
  const { user } = await leaveCodesPage();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tidak bisa terhubung ke Lumio.",
  );
  // React reports the error of the check, although the page handles it.
  vi.mocked(console.error).mockClear();

  answerSession(() => ok(newSession));
  await user.click(button("Coba lagi"));

  await findStartPage();
});
