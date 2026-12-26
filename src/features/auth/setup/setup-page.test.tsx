import {
  act,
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
import {
  closedDialog,
  newCredential,
  openDialog,
  stubPasskeys,
} from "../../../testing/passkeys.ts";
import { readKept } from "../../../testing/read-kept.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session } from "../../../testing/session.ts";
import {
  button,
  enter,
  findSignInPage,
  findStartPage,
} from "../../../testing/signed-in.ts";

const START = "/api/platform/auth/setup/start";
const COMPLETE = "/api/platform/auth/setup";

const link = `/setup#token=${token}`;

const typed = { code: "482913" };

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
  device = stubPasskeys();
});

let device: ReturnType<typeof stubPasskeys>;

/** The session that the set-up starts. */
const newSession = session({ email: account.email });

function answerSession(answer: () => Response) {
  apiServer.use(http.get("/api/platform/auth/get-session", answer));
}

const heading = (name: string) => screen.findByRole("heading", { name });
const findChoosePage = () => heading("Aktifkan akunmu");
const findAuthenticatorPage = () => heading("Hubungkan autentikator");
const findCodesPage = () => heading("Simpan kode pemulihan");
const findDeadLink = () => heading("Link ini tidak berlaku lagi");

const passkeyName = () => screen.getByRole("textbox", { name: "Nama passkey" });
const code = () =>
  screen.getByRole("textbox", { name: "2. Ketik kode 6 angka dari aplikasi" });
const qrCode = () =>
  screen.getByRole("img", { name: "Kode QR untuk aplikasi autentikator" });
const checkbox = () => screen.getByRole("checkbox");
const containing = (text: string) => expect.stringContaining(text) as string;

async function openAuthenticatorPage() {
  const app = renderApp(link);
  await findChoosePage();
  await app.user.click(button("Pakai aplikasi autentikator"));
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
  await findChoosePage();
  expect(readKept({ router, queryClient })).not.toContain(token);
  expect(router.state.location.href).toBe("/setup/account");
  expect(passkeyName()).toHaveFocus();
  expect(passkeyName()).toHaveAccessibleDescription(
    containing(`Halo, Rina. Pilih cara masuk untuk ${account.email}.`),
  );
  await user.click(button("Pakai aplikasi autentikator"));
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

  await waitFor(() =>
    expect(readKept({ router, queryClient })).not.toContain(account.secret),
  );
  for (const secret of recoveryCodes) {
    expect(readKept({ router, queryClient })).not.toContain(secret);
  }

  await user.click(checkbox());
  answerSession(() => ok(newSession));
  await user.click(button("Masuk ke Console"));
  await findStartPage();
  expect(router.state.location.pathname).toBe("/shops");
  // Back must not lead to the link.
  expect(router.history.length).toBe(1);
  expect(readKept({ router, queryClient })).not.toContain(token);
  expect(start.mock.calls).toEqual([[{ token }]]);
  expect(complete.mock.calls).toEqual([[{ token, ...typed }]]);
});

test("asks for one secret only, because a second one makes the scan worthless", async () => {
  configure({ reactStrictMode: true });
  onTestFinished(() => configure({ reactStrictMode: false }));
  const { user } = await openAuthenticatorPage();

  comeBackToPage();
  await user.click(button("Pilih cara lain"));
  await findChoosePage();
  await user.click(button("Pakai aplikasi autentikator"));
  await findAuthenticatorPage();
  await enter(user, typed.code);
  await findCodesPage();

  expect(start).toHaveBeenCalledOnce();
  expect(complete.mock.calls).toEqual([[{ token, ...typed }]]);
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

  await findChoosePage();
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

  await findChoosePage();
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

test("a wrong code stays to be read, and the next one goes out", async () => {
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

  await user.click(button("Pilih cara lain"));
  await findChoosePage();
  expect(button("Buat passkey")).toBeDisabled();
  await user.click(button("Pakai aplikasi autentikator"));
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
  "with $name the set-up leads to the sign-in with the email filled in",
  async ({ answer }) => {
    answerSession(answer);
    const { router, queryClient } = await leaveCodesPage();

    await findSignInPage();
    expect(screen.getByRole("alert")).toHaveTextContent("Akunmu aktif.");
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(
      account.email,
    );
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveFocus();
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

const uuid = expect.stringMatching(/^[0-9a-f-]{36}$/) as string;
const passkey = { id: uuid, name: "Perangkat ini", credential: newCredential };

/** A new link state: each call has a secret and a challenge of its own. */
function numberTheStarts() {
  let count = 0;
  start.mockImplementation(() => {
    count += 1;
    return ok({
      ...account,
      secret: String.fromCharCode(64 + count).repeat(32),
      passkey: { publicKey: { challenge: `challenge ${count}` } },
    });
  });
}
const askedChallenges = () =>
  device.create.mock.calls.map(([{ publicKey }]) => publicKey.challenge);

test("a passkey finishes the set-up without recovery codes and opens the console", async () => {
  const { user, router, queryClient } = renderApp(link);
  await findChoosePage();
  expect(passkeyName()).toHaveValue("Perangkat ini");
  answerSession(() => ok(newSession));
  await user.clear(passkeyName());
  // A tab, as a cell of a table brings it.
  await user.paste("  Laptop\tkantor ");
  await user.keyboard("{Enter}");

  await findStartPage();
  expect(complete.mock.calls).toEqual([
    [{ token, passkey: { ...passkey, name: "Laptop kantor" } }],
  ]);
  expect(start).toHaveBeenCalledOnce();
  expect(router.history.length).toBe(1);
  const kept = readKept({ router, queryClient });
  for (const secret of [token, account.secret]) {
    expect(kept).not.toContain(secret);
  }
});

test.each([
  { text: "   ", message: "Tulis nama untuk passkey ini." },
  { text: "a".repeat(61), message: "Tulis nama paling panjang 60 karakter." },
])("the name $text goes nowhere: $message", async ({ text, message }) => {
  const { user } = renderApp(link);
  await findChoosePage();
  await user.clear(passkeyName());
  await enter(user, text);

  await waitFor(() =>
    expect(passkeyName()).toHaveAccessibleDescription(containing(message)),
  );
  expect(passkeyName()).toHaveFocus();
  expect(device.create).not.toHaveBeenCalled();
});

test("a dialog that was closed says so, and the next try has a new challenge", async () => {
  numberTheStarts();
  device.create.mockRejectedValueOnce(closedDialog());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Passkey belum dibuatCoba lagi, atau pakai aplikasi autentikator.",
  );
  await waitFor(() => expect(passkeyName()).toHaveFocus());
  expect(passkeyName()).toHaveAccessibleDescription(
    containing("Passkey belum dibuat"),
  );
  expect(complete).not.toHaveBeenCalled();
  expect(start).toHaveBeenCalledOnce();

  answerSession(() => ok(newSession));
  await user.click(button("Buat passkey"));
  await findStartPage();
  expect(askedChallenges()).toEqual(["challenge 1", "challenge 2"]);
});

test("after a passkey that the API refused, the page of the app shows the secret that counts", async () => {
  numberTheStarts();
  complete.mockImplementation(() =>
    fail(400, "E-700030", { field: "passkey" }),
  );
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByText("Passkey belum dibuat");
  await user.click(button("Buat passkey"));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(2));
  await screen.findByText("Passkey belum dibuat");

  await user.click(button("Pakai aplikasi autentikator"));
  await findAuthenticatorPage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByText(/^BBBB BBBB/)).toBeInTheDocument();
  expect(start).toHaveBeenCalledTimes(2);
});

test("a link that ended before the next passkey is dead", async () => {
  device.create.mockRejectedValueOnce(closedDialog());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByText("Passkey belum dibuat");

  start.mockImplementation(() => fail(400, "E-700002"));
  await user.click(button("Buat passkey"));
  await findDeadLink();
});

test("a page that closes ends the dialog of the browser", async () => {
  device.create.mockImplementation(openDialog);
  const { user, router } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await waitFor(() => expect(device.create).toHaveBeenCalled());
  const signal = device.create.mock.calls[0]?.[0].signal;
  expect(signal?.aborted).toBe(false);

  await act(() => router.navigate({ to: "/sign-in" }));
  await findSignInPage();
  expect(signal?.aborted).toBe(true);
  expect(complete).not.toHaveBeenCalled();
});

test("without passkeys in the browser only the app is offered", async () => {
  vi.unstubAllGlobals();
  renderApp(link);
  await findAuthenticatorPage();
  expect(
    screen.queryByRole("button", { name: "Pilih cara lain" }),
  ).not.toBeInTheDocument();
});

test("a session that is missing after a passkey leads to the sign-in with it", async () => {
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));

  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Akunmu aktif. Masuk dengan passkey yang baru kamu buat.",
  );
});

test("a new secret whose answer was lost is asked for again before the app is offered", async () => {
  numberTheStarts();
  device.create.mockRejectedValueOnce(closedDialog());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByText("Passkey belum dibuat");
  start.mockImplementationOnce(() => HttpResponse.error());
  await user.click(button("Buat passkey"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tidak bisa terhubung ke Lumio.",
  );

  await user.click(button("Pakai aplikasi autentikator"));
  await findAuthenticatorPage();
  expect(screen.getByText(/^BBBB BBBB/)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await enter(user, typed.code);
  await findCodesPage();
});

test("a passkey whose answer was lost, and that has used up the link, signs in", async () => {
  complete.mockImplementationOnce(() => {
    start.mockImplementation(() => fail(400, "E-700002"));
    return HttpResponse.error();
  });
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByRole("alert");
  await user.click(button("Buat passkey"));

  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Akunmu mungkin sudah aktif. Coba masuk dengan passkey tadi. Kalau ditolak, minta Owner kirim link baru.",
  );

  apiServer.use(
    http.post("/api/platform/auth/sign-in/passkey/start", () =>
      ok({ publicKey: { challenge: "sign-in" } }),
    ),
    http.post("/api/platform/auth/sign-in/passkey", () =>
      fail(401, "E-700001"),
    ),
  );
  await user.click(button("Masuk dengan passkey"));
  expect(
    await screen.findByText(
      "Pakai passkey lain, atau minta Owner kirim link baru.",
    ),
  ).toBeInTheDocument();
});

test("a refusal after a lost answer does not bring the old secret back", async () => {
  numberTheStarts();
  device.create.mockRejectedValueOnce(closedDialog());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByText("Passkey belum dibuat");
  start.mockImplementationOnce(() => HttpResponse.error());
  await user.click(button("Buat passkey"));
  await screen.findByText(/Tidak bisa terhubung/);
  start.mockImplementationOnce(() =>
    fail(429, "E-100007", { retryAfterSeconds: 480 }),
  );
  await user.click(button("Buat passkey"));
  await screen.findByText(/Coba lagi 8 menit lagi/);

  await user.click(button("Pakai aplikasi autentikator"));
  await findAuthenticatorPage();
  expect(screen.getByText(/^BBBB BBBB/)).toBeInTheDocument();
});

test("the way to the app after a lost passkey that has used up the link signs in too", async () => {
  complete.mockImplementationOnce(() => {
    start.mockImplementation(() => fail(400, "E-700002"));
    return HttpResponse.error();
  });
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByRole("alert");
  await user.click(button("Pakai aplikasi autentikator"));

  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Akunmu mungkin sudah aktif.",
  );
});

test("a lost passkey is forgotten once the link has shown that it still works", async () => {
  complete.mockImplementationOnce(() => HttpResponse.error());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  await screen.findByText(/Tidak bisa terhubung/);
  device.create.mockRejectedValueOnce(closedDialog());
  await user.click(button("Buat passkey"));
  await screen.findByText("Passkey belum dibuat");

  start.mockImplementation(() => fail(400, "E-700002"));
  await user.click(button("Buat passkey"));
  await findDeadLink();
});

test("a second failure on the way to the app is said again", async () => {
  numberTheStarts();
  complete.mockImplementationOnce(() => HttpResponse.error());
  const { user } = renderApp(link);
  await findChoosePage();
  await user.click(button("Buat passkey"));
  const first = await screen.findByRole("alert");
  start.mockImplementationOnce(() => HttpResponse.error());
  await user.click(button("Pakai aplikasi autentikator"));

  await waitFor(() => expect(first).not.toBeInTheDocument());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Tidak bisa terhubung ke Lumio.",
  );
  await user.click(button("Pakai aplikasi autentikator"));
  await findAuthenticatorPage();
});
