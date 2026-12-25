import { useQuery } from "@tanstack/react-query";
import { lazyRouteComponent } from "@tanstack/react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { expect, onTestFinished, test, vi } from "vitest";
import { sessionQuery } from "../features/auth/session.ts";
import type { PlatformSession } from "../lib/api/generated/model/index.valibot.ts";
import type { createAppRouter } from "../router.tsx";
import { apiServer, fail, ok } from "../testing/api-server.ts";
import { hold } from "../testing/hold.ts";
import { renderApp } from "../testing/render-app.tsx";
import { session } from "../testing/session.ts";
import { findSignInPage, findStartPage, signIn } from "../testing/signed-in.ts";

const SESSION = "/api/platform/auth/get-session";
const SIGN_OUT = "/api/platform/auth/sign-out";

type Router = ReturnType<typeof createAppRouter>;

const budi = session({
  staffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8c01",
  name: "Budi",
  email: "budi@example.com",
  csrfToken: "b".repeat(64),
});

const answerSession = (answer: () => Response | Promise<Response>) =>
  apiServer.use(http.get(SESSION, answer));

/** An address without a page of its own, so the frame has only this message. */
async function openUnknownPage() {
  answerSession(() => ok(session()));
  const app = renderApp("/tidak-ada");
  await findUnknownPage();
  return app;
}

const findUnknownPage = () =>
  screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
const signOutButton = () => screen.getByRole("button", { name: /Keluar/ });

const noInvoices = () => session({ permissions: ["audit.view"] });
const noAccess = { name: "Kamu tidak punya akses ke Tagihan" };

/** The person comes back to this tab, and the API gives this session by now. */
function comeBackWith(next: PlatformSession) {
  answerSession(() => ok(next));
  window.dispatchEvent(new Event("visibilitychange"));
}

/** Shows this component at the address, once its code may load. */
function replacePage(
  router: Router,
  routeId: "/_signed-in/shops/" | "/sign-in",
  page: () => ReactNode,
  loaded = Promise.resolve(),
) {
  const route = router.routesById[routeId];
  const { component } = route.options;
  onTestFinished(() => {
    route.update({ component });
  });
  route.update({
    component: lazyRouteComponent(async () => {
      await loaded;
      return { default: page };
    }),
  });
}

test("the frame says who is signed in", async () => {
  const role = { ...session().role, name: "Finance", isOwner: false };
  answerSession(() => ok(session({ name: "Rina Wijaya", role })));
  renderApp("/");

  const frame = within(await screen.findByRole("banner"));
  expect(frame.getByText("Rina Wijaya")).toBeInTheDocument();
  expect(frame.getByText("Finance")).toBeInTheDocument();
});

test("a page closes when the role loses it, and opens again when it comes back", async () => {
  answerSession(() => ok(session()));
  renderApp("/invoices");
  const findInvoices = () =>
    screen.findByRole("heading", { name: "Semua tagihan sudah lunas" });
  await findInvoices();
  const entry = () => screen.queryByRole("link", { name: "Tagihan" });
  expect(entry()).toBeInTheDocument();

  comeBackWith(noInvoices());
  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();
  expect(screen.queryByText(/sudah lunas/)).not.toBeInTheDocument();
  expect(entry()).not.toBeInTheDocument();

  comeBackWith(session());
  expect(await findInvoices()).toBeInTheDocument();
  expect(entry()).toBeInTheDocument();
});

test("the rule of a menu entry closes the pages below it too, and a closed page leads to an open one", async () => {
  answerSession(() => ok(noInvoices()));
  const { user, router } = renderApp("/invoices-lain");
  await findUnknownPage();

  router.history.push("/invoices/7");
  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Ke Toko" }));
  expect(await findStartPage()).toBeInTheDocument();
});

test("a page closes when the API refuses to read it", async () => {
  // The role has lost the invoices since the console read the session.
  apiServer.use(
    http.get("/api/platform/invoices", () => {
      answerSession(() => ok(noInvoices()));
      return fail(403, "E-110011");
    }),
  );
  answerSession(() => ok(session()));
  renderApp("/invoices");

  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();
});

test("a check of the session that failed in the background does not close the console", async () => {
  const { user, queryClient } = await openUnknownPage();
  answerSession(() => fail(404, "E-100002"));
  window.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() =>
    expect(queryClient.getQueryState(sessionQuery.queryKey)?.status).toBe(
      "error",
    ),
  );

  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));

  expect(await findStartPage()).toBeInTheDocument();
  expect(signOutButton()).toBeInTheDocument();
});

test("a sign-out with an old token is refused at once, and then the frame says who is signed in", async () => {
  const { user } = await openUnknownPage();
  // Budi has signed in in a window beside this one.
  const { released, release } = hold();
  answerSession(async () => {
    await released;
    return ok(budi);
  });
  apiServer.use(http.post(SIGN_OUT, () => fail(403, "E-110007")));

  await user.click(signOutButton());
  expect(await screen.findByRole("alert")).toBeInTheDocument();

  release();
  expect(await screen.findByText("Budi")).toBeInTheDocument();
});

test("a page that breaks keeps the frame, and the next page opens", async () => {
  vi.mocked(console.error).mockImplementation(() => {});
  const { user, router } = await openUnknownPage();
  replacePage(router, "/_signed-in/shops/", () => {
    throw new Error("broken page");
  });
  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));

  const broken = { name: "Ada yang tidak beres" };
  expect(await screen.findByRole("heading", broken)).toBeInTheDocument();
  expect(signOutButton()).toBeInTheDocument();

  router.history.back();
  expect(await findUnknownPage()).toBeInTheDocument();
  expect(screen.queryByRole("heading", broken)).not.toBeInTheDocument();
  expect(console.error).toHaveBeenCalled();
  vi.mocked(console.error).mockClear();
});

test("the data of a person goes before the session of somebody else shows", async () => {
  const { user, router, queryClient } = await openUnknownPage();
  let shop = "Kopi Senja";
  replacePage(router, "/_signed-in/shops/", function ShopPage() {
    const { data } = useQuery({
      queryKey: ["shops"],
      queryFn: () => shop,
      // Only a new session may take the data away, not the focus.
      staleTime: Infinity,
    });
    return (
      <main>
        <h1>{data}</h1>
        <input aria-label="Cari" />
      </main>
    );
  });
  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));
  await screen.findByRole("heading", { name: "Kopi Senja" });
  await user.type(screen.getByLabelText("Cari"), "teh");
  shop = "Warung Budi";

  // Another role of the same person takes nothing away.
  comeBackWith(session({ role: { ...session().role, name: "Finance" } }));
  await screen.findByText("Finance");
  expect(queryClient.getQueryData(["shops"])).toBe("Kopi Senja");
  expect(screen.getByLabelText("Cari")).toHaveValue("teh");

  const mixedPages: string[] = [];
  const observer = new MutationObserver(() => {
    const text = document.body.textContent ?? "";
    if (text.includes("Budi") && text.includes("Kopi Senja")) {
      mixedPages.push(text);
    }
  });
  onTestFinished(() => observer.disconnect());
  observer.observe(document.body, {
    characterData: true,
    childList: true,
    subtree: true,
  });
  comeBackWith(budi);

  await screen.findByRole("heading", { name: "Warung Budi" });
  expect(screen.getByLabelText("Cari")).toHaveValue("");
  expect(mixedPages).toEqual([]);
});

test.each([
  { name: "a finished sign-out", answer: () => ok(null) },
  {
    name: "a sign-out of a session that was over",
    answer: () => fail(401, "E-110006"),
  },
])("$name leaves nothing of the person to the next one", async ({ answer }) => {
  const app = await openUnknownPage();
  app.queryClient.setQueryData(["shops"], "data of the old session");
  apiServer.use(http.post(SIGN_OUT, answer));
  answerSession(() => fail(401, "E-110006"));

  await app.user.click(signOutButton());

  await findSignInPage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue("");
  const cached = app.queryClient.getQueryCache().getAll();
  expect(cached.flatMap(({ state }) => state.data ?? [])).toEqual([]);

  // The next person starts at the start page, not where the last one was.
  await signIn(app, budi);
  await findStartPage();
  expect(screen.getByText("Budi")).toBeInTheDocument();
  expect(app.router.history.length).toBe(1);
});

test.each([
  {
    name: "an outage",
    answer: () => fail(503, "E-100004"),
    text: "Lumio sedang ada gangguan. Coba lagi beberapa menit lagi.",
  },
  {
    name: "no connection",
    answer: () => HttpResponse.error(),
    text: "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  },
])(
  "$name keeps the person signed in and says so on this page only",
  async ({ answer, text }) => {
    const { user } = await openUnknownPage();
    apiServer.use(http.post(SIGN_OUT, answer));

    await user.click(signOutButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(text);

    await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));
    await findStartPage();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    apiServer.use(http.post(SIGN_OUT, () => ok(null)));
    answerSession(() => fail(401, "E-110006"));
    await user.click(signOutButton());
    expect(await findSignInPage()).toBeInTheDocument();
  },
);

test("a sign-out whose answer was lost leaves no address to the next person", async () => {
  const app = await openUnknownPage();
  apiServer.use(http.post(SIGN_OUT, () => HttpResponse.error()));
  await app.user.click(signOutButton());
  await screen.findByRole("alert");

  // The server did end the session, and the focus of the window finds out.
  answerSession(() => fail(401, "E-110006"));
  window.dispatchEvent(new Event("visibilitychange"));
  await findSignInPage();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  await signIn(app, budi);
  await findStartPage();
  expect(screen.getByText("Budi")).toBeInTheDocument();
});

test("the late answer to a sign-out leaves the next session alone", async () => {
  const app = await openUnknownPage();
  const { released, release } = hold();
  apiServer.use(
    http.post(SIGN_OUT, async () => {
      await released;
      return ok(null);
    }),
  );
  await app.user.click(signOutButton());
  const [signOut] = app.queryClient.getMutationCache().getAll();
  // Meanwhile the focus of the window finds out that the session is over.
  answerSession(() => fail(401, "E-110006"));
  window.dispatchEvent(new Event("visibilitychange"));
  await findSignInPage();
  await signIn(app, budi);
  await findStartPage();

  release();
  await waitFor(() => expect(signOut.state.status).toBe("success"));

  expect(await findStartPage()).toBeInTheDocument();
  expect(screen.getByText("Budi")).toBeInTheDocument();
});

test("a sign-out takes the frame away before the sign-in page has loaded", async () => {
  const { user, router } = await openUnknownPage();
  const { released, release } = hold();
  replacePage(router, "/sign-in", () => <h1>Sign-in page</h1>, released);
  apiServer.use(http.post(SIGN_OUT, () => ok(null)));
  const asked = vi.fn(() => fail(401, "E-110006"));
  answerSession(asked);

  await user.click(signOutButton());

  await waitFor(() =>
    expect(screen.queryByRole("banner")).not.toBeInTheDocument(),
  );
  expect(screen.queryByText("Rina")).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Memuat" })).toBeInTheDocument();

  release();
  expect(
    await screen.findByRole("heading", { name: "Sign-in page" }),
  ).toBeInTheDocument();
  // Only the sign-in page looks for a session, and this one does not.
  expect(asked).not.toHaveBeenCalled();
});

test("a check from before the sign-in does not bring somebody else back", async () => {
  const check = hold();
  const nextPage = hold();
  const asked = vi.fn<() => void>();
  answerSession(async () => {
    asked();
    await check.released;
    return ok(session());
  });
  const app = renderApp("/sign-in");
  await waitFor(() => expect(asked).toHaveBeenCalled());
  // The answer comes while the sign-in page still waits for the next one.
  replacePage(app.router, "/_signed-in/shops/", () => null, nextPage.released);
  await signIn(app, budi);
  await waitFor(() =>
    expect(app.router.state.location.pathname).toBe("/shops"),
  );

  check.release();
  await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
  nextPage.release();

  expect(await screen.findByText("Budi")).toBeInTheDocument();
});
