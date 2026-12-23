import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test, vi } from "vitest";
import { getPlatformSession } from "../../lib/api/generated/endpoints.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { findStartPage } from "../../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const SIGN_IN = "/api/platform/auth/sign-in";

type App = ReturnType<typeof renderApp>;

const answerSession = (answer: () => Response | Promise<Response>) =>
  apiServer.use(http.get(SESSION, answer));

const signInHeading = { name: "Masuk ke Console" };
const findSignInPage = () => screen.findByRole("heading", signInHeading);

function focusWindow() {
  window.dispatchEvent(new Event("visibilitychange"));
}

async function signIn({ user }: App) {
  apiServer.use(http.post(SIGN_IN, () => ok(session())));
  await user.type(
    screen.getByRole("textbox", { name: "Email" }),
    session().email,
  );
  await user.type(screen.getByLabelText("Kata sandi"), "teh-manis-sore");
  await user.keyboard("{Enter}");
  await user.type(screen.getByRole("textbox", { name: /^Kode/ }), "482913");
  await user.keyboard("{Enter}");
}

test.each([
  { wanted: "/", opened: "/" },
  {
    wanted: "/toko/7?halaman=2&cari=kopi#tagihan",
    opened: "/toko/7?halaman=2&cari=kopi#tagihan",
  },
  // A link from outside must not lead to another host.
  { wanted: "//evil.example/toko", opened: "/evil.example/toko" },
])(
  "$wanted leads to the sign-in without a session, and back after it",
  async ({ wanted, opened }) => {
    answerSession(() => fail(401, "E-110006"));
    const app = renderApp(wanted);
    await findSignInPage();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(app.router.state.location.href).toBe("/sign-in");

    await signIn(app);

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", signInHeading),
      ).not.toBeInTheDocument(),
    );
    expect(app.router.state.location.href).toBe(opened);
    // Back must not lead to the sign-in.
    expect(app.router.history.length).toBe(1);
  },
);

test("a sign-in in another tab opens the page that was wanted here", async () => {
  answerSession(() => fail(401, "E-110006"));
  const { router } = renderApp("/toko/7");
  await findSignInPage();

  answerSession(() => ok(session()));
  focusWindow();

  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  expect(router.state.location.href).toBe("/toko/7");
});

test("the end of a session leads to the sign-in, keeps nothing there, and leads back", async () => {
  answerSession(() => ok(session()));
  const app = renderApp("/toko/7?halaman=2");
  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  app.queryClient.setQueryData(["shops"], "data of the old session");
  answerSession(() => fail(401, "E-110006"));

  await expect(getPlatformSession()).rejects.toThrow();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Sesimu berakhir. Masuk lagi untuk lanjut.",
  );
  const email = screen.getByRole("textbox", { name: "Email" });
  expect(email).toHaveValue("");
  expect(email).toHaveFocus();
  const cached = app.queryClient.getQueryCache().getAll();
  expect(cached.flatMap(({ state }) => state.data ?? [])).toEqual([]);
  const { href, state } = app.router.history.location;
  const kept = JSON.stringify([
    href,
    state,
    { ...localStorage },
    { ...sessionStorage },
  ]);
  for (const secret of [session().email, session().csrfToken]) {
    expect(kept).not.toContain(secret);
  }

  await signIn(app);

  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  expect(app.router.state.location.href).toBe("/toko/7?halaman=2");
  expect(app.router.history.length).toBe(1);
});

test("a session that ended goes on here after a sign-in in another tab", async () => {
  answerSession(() => ok(session()));
  const { router } = renderApp("/toko/7");
  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  answerSession(() => fail(401, "E-110006"));
  await expect(getPlatformSession()).rejects.toThrow();
  await screen.findByRole("alert");

  // A code signs in once, so a second tab could not use the same one.
  answerSession(() => ok(session()));
  focusWindow();

  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  expect(router.state.location.href).toBe("/toko/7");
});

test.each([
  {
    name: "no connection",
    answer: () => HttpResponse.error(),
    text: "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  },
  {
    name: "a console that is switched off",
    answer: () => fail(404, "E-100002"),
    text: "Lumio sedang ada gangguan. Coba lagi beberapa menit lagi.",
  },
])(
  "$name keeps the page closed until a second check",
  async ({ answer, text }) => {
    vi.mocked(console.error).mockImplementation(() => {});
    answerSession(answer);
    const { router, user } = renderApp("/");

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(router.state.location.pathname).toBe("/");

    answerSession(() => ok(session()));
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(await findStartPage()).toBeInTheDocument();
    // React reports the error of the check, although the page handles it.
    expect(console.error).toHaveBeenCalled();
    vi.mocked(console.error).mockClear();
  },
);

test("a check that takes longer than a second says that it loads", async () => {
  const { released, release } = hold();
  answerSession(async () => {
    await released;
    return ok(session());
  });
  renderApp("/");

  expect(
    await screen.findByRole("img", { name: "Memuat" }, { timeout: 2000 }),
  ).toBeInTheDocument();

  release();
  expect(await findStartPage()).toBeInTheDocument();
});
