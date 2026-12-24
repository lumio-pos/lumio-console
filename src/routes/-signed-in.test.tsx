import { ReceiptIcon } from "@phosphor-icons/react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { lazyRouteComponent } from "@tanstack/react-router";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { expect, onTestFinished, test, vi } from "vitest";
import type { SidebarItem } from "../components/layout/sidebar.tsx";
import type { PlatformSession } from "../lib/api/generated/model/index.valibot.ts";
import { request } from "../lib/api/request.ts";
import type { createAppRouter } from "../router.tsx";
import { apiServer, fail, ok } from "../testing/api-server.ts";
import { hold } from "../testing/hold.ts";
import { renderApp } from "../testing/render-app.tsx";
import { session } from "../testing/session.ts";
import { findSignInPage, findStartPage, signIn } from "../testing/signed-in.ts";
import { navigation } from "./-navigation.ts";

const SESSION = "/api/platform/auth/get-session";
const SIGN_OUT = "/api/platform/auth/sign-out";
const INVOICES = "/api/platform/invoices";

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

/** Until the end of the test. No page with a rule exists yet. */
function addToMenu(to: string, canOpen: SidebarItem["canOpen"]) {
  navigation.push({
    to: to as SidebarItem["to"],
    icon: ReceiptIcon,
    name: { id: "test.invoices", defaultMessage: "Tagihan" },
    canOpen,
  });
  onTestFinished(() => void navigation.pop());
}

const noAccess = { name: "Kamu tidak punya akses ke Tagihan" };

/** The person comes back to this tab, and the API gives this session by now. */
function comeBackWith(next: PlatformSession) {
  answerSession(() => ok(next));
  window.dispatchEvent(new Event("visibilitychange"));
}

/** Shows this component at the address, once its code may load. */
function replacePage(
  router: Router,
  routeId: "/_signed-in/" | "/_signed-in/$" | "/sign-in",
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

test("the start page and the frame say who is signed in", async () => {
  const role = { ...session().role, name: "Finance", isOwner: false };
  answerSession(() => ok(session({ name: "Rina Wijaya", role })));
  renderApp("/");

  const page = within(await screen.findByRole("main"));
  expect(
    page.getByRole("heading", { level: 1, name: "Halo, Rina Wijaya" }),
  ).toBeInTheDocument();
  expect(page.getByText("Peranmu: Finance")).toBeInTheDocument();
  const frame = within(screen.getByRole("banner"));
  expect(frame.getByText("Rina Wijaya")).toBeInTheDocument();
  expect(frame.getByText("Finance")).toBeInTheDocument();
});

test("a page closes when the role loses it, and opens again when it comes back", async () => {
  addToMenu("/tidak-ada", ({ role }) => role.isOwner);
  await openUnknownPage();
  const entry = () => screen.queryByRole("link", { name: "Tagihan" });
  expect(entry()).toBeInTheDocument();

  comeBackWith(session({ role: { ...session().role, isOwner: false } }));
  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();
  expect(screen.queryByText("Halaman tidak ditemukan")).not.toBeInTheDocument();
  expect(entry()).not.toBeInTheDocument();

  comeBackWith(session());
  expect(await findUnknownPage()).toBeInTheDocument();
  expect(entry()).toBeInTheDocument();
});

test("the rule of a menu entry closes the pages below it too, and a closed page leads to an open one", async () => {
  addToMenu("/tagihan", () => false);
  answerSession(() => ok(session()));
  const { user, router } = renderApp("/tagihan-lain");
  await findUnknownPage();

  router.history.push("/tagihan/7");
  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();

  await user.click(screen.getByRole("link", { name: "Ke Beranda" }));
  expect(await findStartPage()).toBeInTheDocument();
});

/** Reads when it opens, and writes with its button. */
function InvoicesPage() {
  const { isSuccess } = useQuery({
    queryKey: ["invoices"],
    queryFn: () => request(INVOICES, {}),
  });
  const { mutate } = useMutation({
    mutationFn: () => request(INVOICES, { method: "POST" }),
  });
  return (
    isSuccess && (
      <button type="button" onClick={() => mutate()}>
        Tandai dibayar
      </button>
    )
  );
}

async function openInvoices() {
  addToMenu("/tagihan", ({ permissions }) =>
    permissions.includes("invoices.view"),
  );
  answerSession(() => ok(session()));
  const app = renderApp("/");
  await findStartPage();
  replacePage(app.router, "/_signed-in/$", InvoicesPage);
  app.router.history.push("/tagihan");
  return app;
}

/** The role has lost the invoices since the console read the session. */
function refuseInvoices() {
  answerSession(() => ok(session({ permissions: [] })));
  return fail(403, "E-110011");
}

test("a page closes when the API refuses to read it", async () => {
  apiServer.use(http.get(INVOICES, refuseInvoices));
  await openInvoices();

  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();
});

test("a page closes when the API refuses its write", async () => {
  apiServer.use(
    http.get(INVOICES, () => ok(null)),
    http.post(INVOICES, refuseInvoices),
  );
  const { user } = await openInvoices();

  await user.click(await screen.findByRole("button", { name: /^Tandai/ }));

  expect(await screen.findByRole("heading", noAccess)).toBeInTheDocument();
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
  replacePage(router, "/_signed-in/", () => {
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
  replacePage(router, "/_signed-in/", function ShopPage() {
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
  expect(await findStartPage()).toHaveTextContent("Halo, Budi");
  expect(app.router.history.length).toBe(1);
});

test.each([
  {
    name: "an outage",
    answer: () => fail(503, "E-100003"),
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
  expect(await findStartPage()).toHaveTextContent("Halo, Budi");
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

  expect(await findStartPage()).toHaveTextContent("Halo, Budi");
  expect(app.router.state.location.pathname).toBe("/");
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
  replacePage(app.router, "/_signed-in/", () => null, nextPage.released);
  await signIn(app, budi);
  await waitFor(() => expect(app.router.state.location.pathname).toBe("/"));

  check.release();
  await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
  nextPage.release();

  expect(await screen.findByText("Budi")).toBeInTheDocument();
});
