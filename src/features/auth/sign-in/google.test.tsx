import { act, configure, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { hold } from "../../../testing/hold.ts";
import { readKept } from "../../../testing/read-kept.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session, signInStep } from "../../../testing/session.ts";
import {
  appCode,
  button,
  email,
  enter,
  findEmailCodePage,
  findSignInPage,
  findStartPage,
} from "../../../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const METHODS = "/api/platform/auth/sign-in/methods";
const EMAIL_START = "/api/platform/auth/sign-in/email/start";
const START = "/api/platform/auth/sign-in/google/start";
const CONFIRM = "/api/platform/auth/sign-in/google";
const COMPLETE = "/api/platform/auth/sign-in/second-step";

const authorizationUrl =
  "https://accounts.google.com/o/oauth2/v2/auth?client_id=lumio&state=1e5";
const incomplete =
  "Masuk dengan Google belum selesaiCoba lagi, atau masuk dengan kode email.";
const unavailable =
  "Google sedang tidak bisa dihubungiCoba lagi beberapa menit lagi, atau masuk dengan kode email.";
const off = "Masuk dengan Google belum tersediaMasuk dengan kode email dulu.";

const findAppCodePage = () =>
  screen.findByRole("heading", { name: "Ketik kode autentikator" });

type Answer = (body?: unknown) => Response | Promise<Response>;

const start = vi.fn<Answer>();
const confirm = vi.fn<Answer>();
const complete = vi.fn<Answer>();

beforeEach(() => {
  start.mockReset().mockImplementation(() => ok({ authorizationUrl }));
  confirm.mockReset().mockImplementation(() => ok(signInStep));
  complete.mockReset().mockImplementation(() => ok(session()));
  apiServer.use(
    http.get(SESSION, () => fail(401, "E-110006")),
    http.post(START, () => start()),
    http.post(CONFIRM, async ({ request }) => confirm(await request.json())),
    http.post(COMPLETE, async ({ request }) => complete(await request.json())),
  );
});

/** Opens the page as Google does. The app reads the address of the window. */
function comeBack(search: string) {
  window.history.replaceState(null, "", `/sign-in/google${search}`);
  onTestFinished(() => window.history.replaceState(null, "", "/"));
  return renderApp(`/sign-in/google${search}`);
}

/** jsdom cannot leave a page. */
function watchLeaving() {
  const assign = vi.fn();
  vi.stubGlobal("location", {
    href: window.location.href,
    origin: window.location.origin,
    search: "",
    assign,
  });
  onTestFinished(() => void vi.unstubAllGlobals());
  return assign;
}

test("with Google on, its button comes after the email and its own button", async () => {
  const { user } = renderApp("/sign-in");
  await findSignInPage();

  expect(email()).toHaveFocus();
  expect(screen.getByText("atau")).toBeInTheDocument();
  await user.tab();
  expect(button("Kirim kode")).toHaveFocus();
  await user.tab();
  expect(button("Masuk dengan Google")).toHaveFocus();
});

test.each<{ name: string; answer: Answer }>([
  { name: "Google off", answer: () => ok({ google: false, apple: false }) },
  { name: "an older API", answer: () => fail(404, "E-100002") },
  { name: "no connection", answer: () => HttpResponse.error() },
  { name: "no answer yet", answer: () => new Promise(() => {}) },
])(
  "with $name the page has the email alone and says nothing",
  async ({ answer }) => {
    apiServer.use(
      http.get(METHODS, () => answer()),
      http.post(EMAIL_START, () => ok(null)),
    );
    const { user } = renderApp("/sign-in");
    await findSignInPage();

    expect(email()).toHaveFocus();
    expect(screen.getAllByRole("button")).toEqual([button("Kirim kode")]);
    expect(screen.queryByText("atau")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await enter(user, "rina@example.com");
    await findEmailCodePage();
  },
);

test("a second visit asks again before the page shows", async () => {
  apiServer.use(http.get(METHODS, () => ok({ google: false, apple: false })));
  const { router } = renderApp("/sign-in");
  await findSignInPage();
  expect(screen.getAllByRole("button")).toHaveLength(1);
  await act(() => router.navigate({ to: "/setup" }));

  apiServer.use(
    http.get(METHODS, async () => {
      await delay(100);
      return ok({ google: true, apple: false });
    }),
  );
  void router.navigate({ to: "/sign-in" });
  await findSignInPage();
  expect(button("Masuk dengan Google")).toBeInTheDocument();
});

test("the button sends the whole page to Google, once", async () => {
  const { released, release } = hold();
  start.mockImplementation(async () => {
    await released;
    return ok({ authorizationUrl });
  });
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  const assign = watchLeaving();
  await user.paste("rina@example.com");

  await user.dblClick(button("Masuk dengan Google"));
  await waitFor(() => expect(start).toHaveBeenCalled());
  // An email code would replace the sign-in that is on its way to Google.
  expect(button("Kirim kode")).toBeDisabled();
  expect(email()).toHaveAttribute("readonly");
  await user.click(email());
  await user.keyboard("{Enter}");
  release();

  await waitFor(() => expect(assign.mock.calls).toEqual([[authorizationUrl]]));
  expect(start).toHaveBeenCalledOnce();
});

test.each([
  "https://accounts.google.com.example.com/o/oauth2/v2/auth",
  "http://accounts.google.com/o/oauth2/v2/auth",
  "https://accounts.google.com@example.com/",
  "javascript:alert(1)",
  "/toko",
  `${window.location.origin}/api/draft/google`,
])("does not go to %s", async (address) => {
  start.mockImplementation(() => ok({ authorizationUrl: address }));
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  const assign = watchLeaving();
  await user.click(button("Masuk dengan Google"));

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(assign).not.toHaveBeenCalled();
  expect(button("Masuk dengan Google")).toBeEnabled();
  expect(email()).toHaveFocus();
});

test("does not go to Google when the person left before the answer", async () => {
  const { released, release } = hold();
  start.mockImplementation(async () => {
    await released;
    return ok({ authorizationUrl });
  });
  const { user, router } = renderApp("/sign-in");
  await findSignInPage();
  await user.click(button("Masuk dengan Google"));
  await waitFor(() => expect(start).toHaveBeenCalled());
  apiServer.use(http.get(SESSION, () => ok(session({ name: "Budi" }))));
  router.history.push("/tidak-ada");
  await screen.findByText("Budi");
  const assign = watchLeaving();

  release();
  await waitFor(() => expect(start).toHaveResolved());
  // A turn of the app after the answer.
  await user.click(screen.getByText("Budi"));

  expect(assign).not.toHaveBeenCalled();
});

test("signs in with the code of Google and a code of the app, and keeps neither", async () => {
  configure({ reactStrictMode: true });
  onTestFinished(() => configure({ reactStrictMode: false }));
  const { released, release } = hold();
  confirm.mockImplementation(async () => {
    await released;
    return ok(signInStep);
  });
  // Read as a number, this state would come out as 100000.
  const { user, router, queryClient } = comeBack(
    "?state=1e5&code=4%2F0AQlEd8x&scope=openid+email",
  );

  expect(await screen.findByLabelText("Memuat")).toBeInTheDocument();
  await waitFor(() => expect(confirm).toHaveBeenCalled());
  expect(router.state.location.href).toBe("/sign-in");
  expect(router.history.length).toBe(1);
  release();

  await findAppCodePage();
  expect(confirm.mock.calls).toEqual([[{ code: "4/0AQlEd8x", state: "1e5" }]]);
  expect(appCode()).toHaveFocus();
  expect(appCode()).toHaveAccessibleDescription(
    "Buka aplikasi autentikator, lalu ketik kode terbaru untuk Lumio Console.",
  );
  const kept = readKept({ router, queryClient });
  expect(kept).not.toContain("0AQlEd8x");
  expect(kept).not.toContain("1e5");

  await user.paste("482913");
  await user.click(button("Masuk"));
  await findStartPage();
  expect(complete.mock.calls).toEqual([[{ code: "482913" }]]);
  expect(router.history.length).toBe(1);
});

test.each([
  "",
  "?error=access_denied&error_description=Hubungi%200800&state=1e5",
  "?code=&state=1e5",
  "?code=4%2F0AQlEd8x",
])("an address with %j asks the API nothing", async (search) => {
  const { router } = comeBack(search);
  await findSignInPage();

  expect(screen.getByRole("alert").textContent).toBe(incomplete);
  expect(email()).toHaveFocus();
  expect(email()).toHaveAccessibleDescription(
    "Masuk dengan Google belum selesai Coba lagi, atau masuk dengan kode email.",
  );
  expect(router.state.location.href).toBe("/sign-in");
  expect(confirm).not.toHaveBeenCalled();
});

test("a person who is signed in comes to the start page without a code", async () => {
  apiServer.use(http.get(SESSION, () => ok(session())));
  comeBack("");
  await findStartPage();
});

test.each([
  { name: "E-700026", answer: () => fail(401, "E-700026"), text: incomplete },
  {
    name: "E-700001",
    answer: () => fail(401, "E-700001"),
    text: "Akun Google ini tidak bisa dipakaiPilih akun Google dengan email yang terdaftar di Console, atau masuk dengan kode email.",
  },
  { name: "E-700032", answer: () => fail(503, "E-700032"), text: unavailable },
  { name: "E-700036", answer: () => fail(404, "E-700036"), text: off },
  {
    name: "a person without an authenticator",
    answer: () => ok({ ...signInStep, hasAuthenticator: false }),
    text: "Akunmu belum punya autentikator, jadi belum bisa masuk di sini. Minta Owner kirim link baru.",
  },
])(
  "after $name the first page says what to do, and the email code works",
  async ({ answer, text }) => {
    confirm.mockImplementation(answer);
    apiServer.use(http.post(EMAIL_START, () => ok(null)));
    const { user } = comeBack("?code=4%2F0AQlEd8x&state=1e5");
    await findSignInPage();

    expect(screen.getByRole("alert").textContent).toBe(text);
    expect(email()).toHaveFocus();
    await enter(user, "rina@example.com");
    await findEmailCodePage();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(confirm).toHaveBeenCalledOnce();
  },
);

test("a server without Google says so at the button, and a new try takes the text away", async () => {
  start.mockImplementationOnce(() => fail(404, "E-700036"));
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  await user.paste("rina@");
  await user.click(button("Masuk dengan Google"));

  expect((await screen.findByRole("alert")).textContent).toBe(off);
  expect(email()).toHaveFocus();
  expect(email()).toHaveValue("rina@");

  start.mockImplementationOnce(() => HttpResponse.error());
  await user.click(button("Masuk dengan Google"));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tidak bisa terhubung ke Lumio.",
    ),
  );
  expect(screen.queryByText(off)).not.toBeInTheDocument();
});

test.each([
  {
    when: "at the button",
    open: async () => {
      start.mockImplementation(tooMany);
      const { user } = renderApp("/sign-in");
      await findSignInPage();
      await user.click(button("Masuk dengan Google"));
    },
  },
  {
    when: "on the way back from Google",
    open: () => {
      confirm.mockImplementation(tooMany);
      comeBack("?code=4%2F0AQlEd8x&state=1e5");
      return Promise.resolve();
    },
  },
])(
  "too many tries $when block both ways until the wait is over",
  async ({ open }) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => void vi.useRealTimers());
    await open();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Terlalu banyak percobaan. Coba lagi 8 menit lagi.",
    );
    expect(button("Kirim kode")).toBeDisabled();
    expect(button("Masuk dengan Google")).toBeDisabled();

    vi.setSystemTime(Date.now() + 480_000);
    await waitFor(() => expect(button("Masuk dengan Google")).toBeEnabled(), {
      timeout: 3000,
    });
    expect(button("Kirim kode")).toBeEnabled();
  },
);

function tooMany() {
  return fail(429, "E-100007", { retryAfterSeconds: 480 });
}

test("a server without Google says so after a wait that is over, too", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  onTestFinished(() => void vi.useRealTimers());
  start.mockImplementationOnce(tooMany);
  start.mockImplementationOnce(() => fail(404, "E-700036"));
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  await user.click(button("Masuk dengan Google"));
  await screen.findByRole("alert");
  vi.setSystemTime(Date.now() + 480_000);
  await waitFor(() => expect(button("Masuk dengan Google")).toBeEnabled(), {
    timeout: 3000,
  });

  await user.click(button("Masuk dengan Google"));

  expect((await screen.findByRole("alert")).textContent).toBe(off);
});

test("a refused Google account is not named again after a try with the email", async () => {
  confirm.mockImplementation(() => fail(401, "E-700001"));
  apiServer.use(http.post(EMAIL_START, () => HttpResponse.error()));
  const { user } = comeBack("?code=4%2F0AQlEd8x&state=1e5");
  await findSignInPage();
  await enter(user, "rina@example.com");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Tidak bisa terhubung ke Lumio.",
    ),
  );

  const { released, release } = hold();
  apiServer.use(
    http.post(EMAIL_START, async () => {
      await released;
      return ok(null);
    }),
  );
  await user.keyboard("{Enter}");
  await waitFor(() => expect(button("Masuk dengan Google")).toBeDisabled());
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  release();
  await findEmailCodePage();
});

test("a page that went to Google does not stop the browser later", async () => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout"],
    shouldAdvanceTime: true,
  });
  onTestFinished(() => void vi.useRealTimers());
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  const assign = watchLeaving();
  await user.click(button("Masuk dengan Google"));
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  const stop = vi.spyOn(window, "stop");
  window.dispatchEvent(new Event("pagehide"));

  await act(() => vi.advanceTimersByTimeAsync(30_000));

  expect(stop).not.toHaveBeenCalled();
});

test("the page can be used again at once when nothing goes to Google", async () => {
  const { released, release } = hold();
  start.mockImplementation(async () => {
    await released;
    return ok({ authorizationUrl });
  });
  const { user, router } = renderApp("/sign-in");
  await findSignInPage();
  const assign = watchLeaving();
  await user.click(button("Masuk dengan Google"));
  await waitFor(() => expect(start).toHaveBeenCalled());
  // The guard of this page leads back to the sign-in, which stays in place.
  const guard = hold();
  apiServer.use(
    http.get(SESSION, async () => {
      await guard.released;
      return fail(401, "E-110006");
    }),
  );
  router.history.push("/shops");
  await waitFor(() => expect(router.state.location.pathname).toBe("/shops"));
  release();
  await waitFor(() => expect(start).toHaveResolved());
  await waitFor(() => expect(button("Kirim kode")).toBeEnabled());
  guard.release();

  await waitFor(() => expect(router.state.location.pathname).toBe("/sign-in"));
  expect(button("Masuk dengan Google")).toBeEnabled();
  expect(assign).not.toHaveBeenCalled();
});

test("the page can be used again when the browser does not get to Google", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"], shouldAdvanceTime: true });
  onTestFinished(() => void vi.useRealTimers());
  const { user } = renderApp("/sign-in");
  await findSignInPage();
  const assign = watchLeaving();
  await user.click(button("Masuk dengan Google"));
  await waitFor(() => expect(assign).toHaveBeenCalledOnce());
  expect(button("Kirim kode")).toBeDisabled();

  const stop = vi.spyOn(window, "stop");
  await act(() => vi.advanceTimersByTimeAsync(30_000));

  expect(stop).toHaveBeenCalledOnce();
  expect(screen.getByRole("alert").textContent).toBe(incomplete);
  expect(email()).toHaveFocus();
  expect(button("Kirim kode")).toBeEnabled();
  expect(button("Masuk dengan Google")).toBeEnabled();
  expect(email()).not.toHaveAttribute("readonly");
});

test("the second step leads back to an empty first page, also when it comes too late", async () => {
  complete.mockImplementation(() => fail(401, "E-700026"));
  const { user } = comeBack("?code=4%2F0AQlEd8x&state=1e5");
  await findAppCodePage();
  await enter(user, "482913");

  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Waktu untuk masuk habis.",
  );
  expect(email()).toHaveValue("");
});

test("a Google account that nobody can bind any more leads back at the next try", async () => {
  complete.mockImplementationOnce(() => fail(401, "E-700001"));
  complete.mockImplementationOnce(() => fail(401, "E-700026"));
  const { user } = comeBack("?code=4%2F0AQlEd8x&state=1e5");
  await findAppCodePage();
  await enter(user, "482913");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Kode autentikator salah",
  );

  await enter(user, "111222");
  await findSignInPage();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Waktu untuk masuk habis.",
  );
  expect(button("Masuk dengan Google")).toBeEnabled();
});

test("the person can go back from the second step", async () => {
  const { user } = comeBack("?code=4%2F0AQlEd8x&state=1e5");
  await findAppCodePage();
  await user.click(button("Kembali ke halaman masuk"));

  await findSignInPage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(email()).toHaveValue("");
  expect(email()).toHaveFocus();
});
