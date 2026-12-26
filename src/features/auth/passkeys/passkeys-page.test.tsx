import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test, vi } from "vitest";
import type { PlatformPasskey } from "../../../lib/api/generated/model/index.valibot.ts";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import {
  laptopPasskey as laptop,
  phonePasskey as phone,
} from "../../../testing/passkey-list.ts";
import {
  closedDialog,
  newCredential,
  openDialog,
  stubPasskeys,
} from "../../../testing/passkeys.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import { session } from "../../../testing/session.ts";
import {
  button,
  enter,
  findSignInPage,
  findStartPage,
} from "../../../testing/signed-in.ts";

const LIST = "/api/platform/auth/passkeys";

type Answer = (body?: unknown) => Response | Promise<Response>;
const start = vi.fn<Answer>();
const create = vi.fn<Answer>();
const remove = vi.fn<Answer>();
let stored: PlatformPasskey[];
let device: ReturnType<typeof stubPasskeys>;

beforeEach(() => {
  stored = [laptop, phone];
  start
    .mockReset()
    .mockImplementation(() => ok({ publicKey: { challenge: "new" } }));
  create.mockReset().mockImplementation((body) => {
    const { id, name } = body as PlatformPasskey;
    const made = { ...laptop, id, name };
    stored = [...stored, made];
    return ok(made);
  });
  remove.mockReset().mockImplementation((id) => {
    stored = stored.filter((one) => one.id !== id);
    return ok(null);
  });
  apiServer.use(
    http.get("/api/platform/auth/get-session", () =>
      // No right at all, because the page is for everybody.
      ok(
        session({
          role: { ...session().role, name: "Magang", isOwner: false },
          permissions: [],
        }),
      ),
    ),
    http.get(LIST, () => ok(stored, { total: stored.length })),
    http.post(`${LIST}/start`, () => start()),
    http.post(LIST, async ({ request }) => create(await request.json())),
    http.delete(`${LIST}/:id`, ({ params }) => remove(params.id)),
  );
  device = stubPasskeys();
});

const shownNames = () =>
  screen.getAllByRole("rowheader").map(({ textContent }) => textContent);
const dialog = () => screen.getByRole("dialog");
const nameField = () => screen.getByRole("textbox", { name: "Nama passkey" });

async function openPage() {
  const app = renderApp("/passkeys");
  await screen.findByRole("heading", { level: 1, name: "Passkey" });
  await waitFor(() => expect(button("Tambah passkey")).toBeEnabled());
  return app;
}

async function openAdd() {
  const app = await openPage();
  await app.user.click(button("Tambah passkey"));
  await screen.findByRole("dialog", { name: "Tambah passkey" });
  return app;
}

async function openRemove() {
  const app = await openPage();
  await app.user.click(screen.getByRole("button", { name: /iPhone Rina/ }));
  await app.user.click(
    await screen.findByRole("menuitem", { name: "Hapus passkey" }),
  );
  await screen.findByRole("alertdialog", { name: "Hapus iPhone Rina?" });
  return app;
}

test("the name of the person leads to the passkeys, whatever the role", async () => {
  const { user } = renderApp("/");
  await findStartPage();
  await user.click(
    screen.getByRole("link", { name: "Rina Magang Buka passkey-mu" }),
  );

  await screen.findByRole("rowheader", { name: "Chrome di Windows" });
  expect(shownNames()).toEqual(["Chrome di Windows", "iPhone Rina"]);
  expect(screen.getAllByText("24 Des 2026")).toHaveLength(2);
});

test("says what a passkey is good for while there is none", async () => {
  stored = [];
  await openPage();
  expect(
    screen.getByRole("heading", { level: 2, name: "Belum ada passkey" }),
  ).toBeInTheDocument();
  expect(button("Tambah passkey")).toBeEnabled();
});

test("adds a passkey, and the list shows it", async () => {
  const { user } = await openAdd();
  expect(nameField()).toHaveFocus();
  expect(nameField()).toHaveValue("Perangkat ini");
  await user.clear(nameField());
  await enter(user, "Laptop kantor");

  expect(
    await screen.findByText("Laptop kantor sudah ditambahkan"),
  ).toBeInTheDocument();
  await waitFor(() => expect(shownNames()).toContain("Laptop kantor"));
  expect(create.mock.calls).toEqual([
    [
      {
        id: expect.any(String) as string,
        name: "Laptop kantor",
        credential: newCredential,
      },
    ],
  ]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each<{ name: string; prepare: () => void; message: string }>([
  {
    name: "a closed dialog",
    prepare: () => device.create.mockRejectedValueOnce(closedDialog()),
    message: "Passkey belum dibuatCoba lagi.",
  },
  {
    name: "a passkey that the API refused",
    prepare: () => create.mockImplementationOnce(() => fail(400, "E-700030")),
    message: "Passkey belum dibuatCoba lagi.",
  },
  {
    name: "a device that has one",
    prepare: () =>
      device.create.mockRejectedValueOnce(
        new DOMException("Excluded", "InvalidStateError"),
      ),
    message:
      "Perangkat ini sudah punya passkeyBuat passkey baru di perangkat lain.",
  },
  {
    name: "an eleventh passkey",
    prepare: () => start.mockImplementationOnce(() => fail(409, "E-700031")),
    message: "Kamu sudah punya 10 passkey. Hapus satu dulu.",
  },
])(
  "$name says so, and the next try starts anew",
  async ({ prepare, message }) => {
    prepare();
    const { user } = await openAdd();
    await user.click(button("Buat passkey"));

    expect(await within(dialog()).findByRole("alert")).toHaveTextContent(
      message,
    );
    await waitFor(() => expect(nameField()).toHaveFocus());

    await user.click(button("Buat passkey"));
    await screen.findByText("Perangkat ini sudah ditambahkan");
    expect(start).toHaveBeenCalledTimes(2);
  },
);

test("after a lost answer the same passkey goes out again", async () => {
  create.mockImplementationOnce(() => HttpResponse.error());
  const { user } = await openAdd();
  await user.click(button("Buat passkey"));
  await within(dialog()).findByRole("alert");
  await user.click(button("Buat passkey"));

  await screen.findByText("Perangkat ini sudah ditambahkan");
  const [first, second] = create.mock.calls;
  expect(second).toEqual(first);
  expect(start).toHaveBeenCalledOnce();
  expect(device.create).toHaveBeenCalledOnce();
});

test("a lost try that was stored under its first name ends the dialog", async () => {
  create.mockImplementationOnce(() => HttpResponse.error());
  create.mockImplementationOnce(() => fail(409, "E-100009"));
  const { user } = await openAdd();
  await user.click(button("Buat passkey"));
  await within(dialog()).findByRole("alert");
  await user.clear(nameField());
  await enter(user, "Laptop kantor");

  await screen.findByText("Passkey tadi ternyata sudah tersimpan");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a page that closes ends the dialog of the browser", async () => {
  device.create.mockImplementation(openDialog);
  const { user, router } = await openAdd();
  await user.click(button("Buat passkey"));
  await waitFor(() => expect(device.create).toHaveBeenCalled());
  await act(() => router.navigate({ to: "/" }));
  await findStartPage();
  expect(device.create.mock.calls[0]?.[0].signal.aborted).toBe(true);
});

test("at 10 passkeys the button says why it does nothing", async () => {
  stored = Array.from({ length: 10 }, (_, index) => ({
    ...laptop,
    id: `passkey ${index}`,
  }));
  const { user } = await openPage();
  expect(button("Tambah passkey")).toHaveAttribute("aria-disabled", "true");
  await user.hover(button("Tambah passkey"));

  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Kamu sudah punya 10 passkey. Hapus satu dulu.",
  );
  await user.click(button("Tambah passkey"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a browser without passkeys shows them and says why it adds none", async () => {
  vi.unstubAllGlobals();
  const { user } = await openPage();
  expect(shownNames()).toHaveLength(2);
  await user.hover(button("Tambah passkey"));
  expect(await screen.findByRole("tooltip")).toHaveTextContent(
    "Browser ini tidak bisa membuat passkey.",
  );
});

test("removes a passkey after a question", async () => {
  const { user } = await openRemove();
  expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
    "Passkey ini tidak bisa dipakai masuk lagi. Sesimu di browser lain langsung berakhir.",
  );
  await user.click(button("Hapus passkey"));

  await screen.findByText("iPhone Rina sudah dihapus");
  await waitFor(() => expect(shownNames()).toEqual(["Chrome di Windows"]));
  expect(remove.mock.calls).toEqual([[phone.id]]);
});

test("the only way in stays", async () => {
  remove.mockImplementation(() => fail(409, "E-700027"));
  const { user } = await openRemove();
  await user.click(button("Hapus passkey"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Ini satu-satunya cara masukmu. Tambah passkey lain dulu.",
  );
});

test("a passkey that is gone already leaves the list", async () => {
  const { user } = await openRemove();
  remove.mockImplementation(() => fail(404, "E-700028"));
  stored = [laptop];
  await user.click(button("Hapus passkey"));

  await screen.findByText("Passkey ini sudah tidak ada");
  await waitFor(() => expect(shownNames()).toEqual(["Chrome di Windows"]));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test.each([
  { name: "adding", open: openAdd, press: "Buat passkey" },
  { name: "removing", open: openRemove, press: "Hapus passkey" },
])(
  "$name in an old session asks to sign in again and leads back",
  async ({ open, press }) => {
    start.mockImplementation(() => fail(403, "E-700029"));
    remove.mockImplementation(() => fail(403, "E-700029"));
    apiServer.use(
      http.post("/api/platform/auth/sign-out", () => ok(null)),
      http.post("/api/platform/auth/sign-in/passkey/start", () =>
        ok({ publicKey: { challenge: "sign-in" } }),
      ),
      http.post("/api/platform/auth/sign-in/passkey", () => ok(session())),
    );
    const { user, router } = await open();
    await user.click(button(press));

    const question = await screen.findByRole("alertdialog", {
      name: "Masuk lagi dulu",
    });
    expect(question).toHaveAccessibleDescription(
      "Demi keamanan, passkey hanya bisa ditambah atau dihapus dalam 10 menit setelah masuk.",
    );
    expect(device.create).not.toHaveBeenCalled();
    apiServer.use(
      http.get("/api/platform/auth/get-session", () => fail(401, "E-110006")),
    );
    await user.click(button("Masuk lagi"));

    await findSignInPage();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(router.state.location.href).toBe("/sign-in");
    await user.click(button("Masuk dengan passkey"));
    await screen.findByRole("heading", { level: 1, name: "Passkey" });
  },
);
