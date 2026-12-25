import { act, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import type { ErrorCode } from "../../lib/api/request.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import {
  ownerRole,
  ownRecord,
  role,
  staffMember,
  supportRole,
} from "../../testing/staff.ts";
import { answerChange, sent, serveTeam } from "../../testing/team-api.ts";

const bagas = staffMember();
const intan = staffMember({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d22",
  name: "Intan Permata",
  email: "intan@example.com",
  role: supportRole,
});
/** Invited, and not in the console yet. */
const dimas = staffMember({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d23",
  name: "Dimas Aryanto",
  email: "dimas@example.com",
  hasAccess: false,
  setupLinkExpiresAt: "2026-12-25T02:15:00.000Z",
});

let team: ReturnType<typeof serveTeam>;

beforeEach(() => {
  // 14:15 on 24 December in WIB.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T07:15:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  team = serveTeam({
    people: [bagas, dimas, intan, ownRecord()],
    roles: [supportRole, role(), ownerRole],
  });
});

async function openStaff(url = "/staff") {
  const app = renderApp(url);
  await screen.findByRole("button", { name: "Aksi untuk Rina" });
  return app;
}

const menuButton = ({ name }: PlatformStaff) =>
  screen.getByRole("button", { name: `Aksi untuk ${name}` });

async function choose(user: UserEvent, person: PlatformStaff, action: string) {
  await user.click(menuButton(person));
  await user.click(screen.getByRole("menuitem", { name: action }));
}

const dialog = () => within(screen.getByRole("dialog"));
const question = () => within(screen.getByRole("alertdialog"));

/** The second press comes before the page could turn the button off. */
function pressTwice(button: HTMLElement) {
  act(() => {
    button.click();
    button.click();
  });
}

test("the access says who can sign in, and a link ends at a time in WIB", async () => {
  team.people = [
    bagas,
    dimas,
    { ...intan, hasAccess: false, setupLinkExpiresAt: "2026-12-22T09:40:00Z" },
    // Everybody after a restore of the database.
    { ...ownRecord(), hasAccess: false },
  ];
  await openStaff();

  const [, ...rows] = screen.getAllByRole("row");
  expect(
    rows.map((row) => {
      const [, access, link] = within(row).getAllByRole("cell");
      return [access?.textContent, link?.textContent];
    }),
  ).toEqual([
    ["Aktif", "—"],
    ["Menunggu aktivasi", "Sampai 25 Des, 09.1519 jam lagi"],
    ["Link kedaluwarsa", "Berakhir 22 Des, 16.402 hari lalu"],
    ["Link kedaluwarsa", "—"],
  ]);
});

test.each(["/staff", "/roles"])(
  "%s is closed to everybody but an Owner, and reads nothing",
  async (url) => {
    const read = vi.fn<() => undefined>();
    apiServer.use(
      http.get("/api/platform/auth/get-session", () =>
        ok(session({ role: role() })),
      ),
      http.get("/api/platform/staff", read),
      http.get("/api/platform/roles", read),
    );
    renderApp(url);

    await screen.findByRole("heading", { name: /^Kamu tidak punya akses ke / });
    const menu = within(screen.getByRole("navigation"));
    expect(menu.queryByRole("link", { name: "Staf" })).not.toBeInTheDocument();
    expect(menu.queryByRole("link", { name: "Peran" })).not.toBeInTheDocument();
    expect(read).not.toHaveBeenCalled();
  },
);

async function fillInFitri(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: "Undang staf" }));
  await user.type(
    dialog().getByRole("textbox", { name: "Nama" }),
    "Fitri Handayani",
  );
  await user.type(
    dialog().getByRole("textbox", { name: "Email" }),
    "Fitri@example.com",
  );
  await user.click(dialog().getByRole("button", { name: /Peran/ }));
  await user.click(screen.getByRole("option", { name: "Dukungan" }));
}

const fitri = staffMember({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d24",
  name: "Fitri Handayani",
  email: "fitri@example.com",
  role: supportRole,
  hasAccess: false,
  setupLinkExpiresAt: "2026-12-25T07:15:00.000Z",
});
const sendInvitation = () =>
  dialog().getByRole("button", { name: "Kirim undangan" });

/** The API saves the invitation, but its answer gets lost. */
function loseInvitation() {
  answerChange("POST /staff", () => {
    team.people.push(fitri);
    return HttpResponse.error();
  });
}

test("a lost answer and a double click invite a person once", async () => {
  const { user } = await openStaff();
  await fillInFitri(user);
  loseInvitation();
  await user.click(sendInvitation());

  expect(await dialog().findByRole("alert")).toHaveTextContent(
    /^Tidak bisa terhubung ke Lumio\./,
  );
  // The list behind the dialog was read again.
  expect(await screen.findByText(fitri.email)).toBeInTheDocument();

  answerChange("POST /staff", () => ok(fitri));
  pressTwice(sendInvitation());

  await screen.findByText(/^Fitri Handayani sudah diundang\./);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  const [first, ...others] = sent.mock.calls;
  expect(first).toEqual([
    "POST /staff",
    {
      id: expect.stringMatching(/^[\da-f]{8}-/) as string,
      name: "Fitri Handayani",
      email: "Fitri@example.com",
      roleId: supportRole.id,
    },
  ]);
  expect(others).toEqual([first]);
});

test.each([
  {
    what: "without the marks that nobody sees",
    pasted: "\u202a\u200bfitri@example.com\u202c",
    email: "fitri@example.com",
  },
  {
    what: "with a tab inside it, so that the API refuses it",
    pasted: "Fitri\tfitri@example.com",
    email: "Fitri\tfitri@example.com",
  },
])("a pasted email is sent $what", async ({ pasted, email }) => {
  answerChange("POST /staff", () => ok(fitri));
  const { user } = await openStaff();
  await fillInFitri(user);
  const field = dialog().getByRole("textbox", { name: "Email" });
  await user.clear(field);
  await user.click(field);
  await user.paste(pasted);
  await user.click(sendInvitation());

  await screen.findByText(/^Fitri Handayani sudah diundang\./);
  expect(sent).toHaveBeenCalledWith(
    "POST /staff",
    expect.objectContaining({ email }),
  );
});

test("an invitation that was saved is not sent again with another name", async () => {
  const { user } = await openStaff();
  await fillInFitri(user);
  loseInvitation();
  await user.click(sendInvitation());
  await dialog().findByRole("alert");

  answerChange("POST /staff", () => fail(409, "E-100009"));
  await user.type(dialog().getByRole("textbox", { name: "Nama" }), " Putri");
  await user.click(sendInvitation());

  await screen.findByText(/sebelumnya ternyata sudah tersimpan/);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each<{ code: ErrorCode; status: number; field: string; text: string }>([
  {
    code: "E-700006",
    status: 409,
    field: "email",
    text: "Email ini sudah dipakai Fitri Handayani.",
  },
  {
    code: "E-110001",
    status: 400,
    field: "email",
    text: "Tulis email lengkap, misalnya nama@lumiopos.com.",
  },
  {
    code: "E-100005",
    status: 400,
    field: "roleId",
    text: "Peran ini sudah tidak ada. Pilih yang lain.",
  },
])(
  "$code on $field is said beside that field",
  async ({ code, status, field, text }) => {
    team.people.push(fitri);
    const { user } = await openStaff();
    await fillInFitri(user);
    answerChange("POST /staff", () => fail(status, code, { field }));

    await user.click(sendInvitation());

    await dialog().findByText(text);
    const control = document.activeElement;
    expect(control).toHaveAttribute("name", field);
    expect(control).toHaveAccessibleDescription(text);
    expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
  },
);

test("a link that ends an access is asked about first, and goes out once", async () => {
  const link = `POST /staff/${intan.id}/setup-link` as const;
  answerChange(link, () => ok({ ...dimas, ...intan, hasAccess: false }));
  const { user } = await openStaff();

  await choose(user, intan, "Kirim link baru");
  expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
    /^Akses Intan berhenti sekarang juga /,
  );
  await user.keyboard("{Escape}");
  await waitFor(() => expect(menuButton(intan)).toHaveFocus());
  expect(sent).not.toHaveBeenCalled();

  await choose(user, intan, "Kirim link baru");
  pressTwice(question().getByRole("button", { name: "Kirim link" }));

  await screen.findByText(
    "Link baru untuk Intan Permata dikirim ke intan@example.com",
  );
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(sent.mock.calls).toEqual([[link, undefined]]);
});

test("a link to a person without access goes out at once", async () => {
  const link = `POST /staff/${dimas.id}/setup-link` as const;
  answerChange(link, () => ok(dimas));
  const { user } = await openStaff();

  await choose(user, dimas, "Kirim link baru");

  await screen.findByText(/^Link baru untuk Dimas Aryanto dikirim/);
  expect(sent.mock.calls).toEqual([[link, undefined]]);
});

test("a link that may have gone out is asked about again before the next", async () => {
  const link = `POST /staff/${intan.id}/setup-link` as const;
  answerChange(link, () => HttpResponse.error());
  const { user } = await openStaff();
  await choose(user, intan, "Kirim link baru");
  // Another person can have the same first name.
  expect(
    screen.getByRole("alertdialog", {
      name: "Kirim link baru ke Intan Permata?",
    }),
  ).toHaveAccessibleDescription(/intan@example\.com/);
  const send = () => question().getByRole("button", { name: "Kirim link" });
  await user.click(send());
  expect(await question().findByRole("alert")).toHaveTextContent(
    /^Belum tahu apakah link ini terkirim\./,
  );

  // She can have set her account up with the first link.
  answerChange(link, () => ok({ ...intan, hasAccess: false }));
  await user.click(send());
  await waitFor(() =>
    expect(question().getByRole("alert")).toHaveTextContent(
      /^Intan punya akses sekarang\./,
    ),
  );
  expect(sent).toHaveBeenCalledTimes(1);

  await user.click(send());
  await screen.findByText(/^Link baru untuk Intan Permata dikirim/);
  expect(sent).toHaveBeenCalledTimes(2);
});

test("a lost link to the own account is asked about again too", async () => {
  const link = `POST ${own}/setup-link` as const;
  answerChange(link, () => HttpResponse.error());
  const { user } = await openStaff();
  await choose(user, ownRecord(), "Kirim link baru");
  const send = () => question().getByRole("button", { name: "Kirim link" });
  await user.click(send());
  expect(await question().findByRole("alert")).toHaveTextContent(
    /^Belum tahu apakah link ini terkirim\./,
  );

  await user.click(send());
  await question().findByText(/^Kamu masih punya akses\./);
  expect(sent).toHaveBeenCalledTimes(1);
});

test("a link that was never sent does not count as one that may be", async () => {
  const { user } = await openStaff();
  apiServer.use(http.get("/api/platform/staff", () => HttpResponse.error()));

  await choose(user, dimas, "Kirim link baru");

  await screen.findByRole("alertdialog");
  expect(question().getByRole("alert")).toHaveTextContent(
    /^Tidak bisa terhubung ke Lumio\./,
  );
  expect(sent).not.toHaveBeenCalled();
});

test("a person who has access by now is asked about too", async () => {
  const link = `POST /staff/${dimas.id}/setup-link` as const;
  answerChange(link, () => ok(dimas));
  const { user } = await openStaff();
  const active = { ...dimas, hasAccess: true, setupLinkExpiresAt: null };
  team.people = [bagas, active, intan, ownRecord()];

  await choose(user, dimas, "Kirim link baru");

  expect(await screen.findByRole("alertdialog")).toHaveAccessibleDescription(
    /^Akses Dimas berhenti sekarang juga /,
  );
  expect(question().getByRole("alert")).toHaveTextContent(
    "Dimas baru saja mengaktifkan akunnya.",
  );
  expect(sent).not.toHaveBeenCalled();

  await user.click(question().getByRole("button", { name: "Kirim link" }));
  await screen.findByText(/^Link baru untuk Dimas Aryanto dikirim/);
});

test("a link that did not go out says why, and the page waits for that", async () => {
  const answer = hold();
  answerChange(`POST /staff/${dimas.id}/setup-link`, async () => {
    await answer.released;
    return fail(429, "E-100007", { retryAfterSeconds: 700 });
  });
  // From the shops, so that nothing has to be loaded for the way back.
  const { user, router } = renderApp("/shops");
  await user.click(await screen.findByRole("link", { name: "Staf" }));
  await screen.findByRole("button", { name: "Aksi untuk Rina" });
  await choose(user, dimas, "Kirim link baru");
  await waitFor(() => expect(sent).toHaveBeenCalled());

  await user.click(screen.getByRole("link", { name: "Toko" }));
  expect(router.state.location.pathname).toBe("/staff");
  await screen.findByText(/^Link untuk Dimas Aryanto masih dikirim\./);
  // Nothing goes away with a filter.
  await user.click(screen.getByRole("button", { name: /Semua peran/ }));
  await user.click(screen.getByRole("option", { name: "Keuangan" }));
  await waitFor(() =>
    expect(router.state.location.search).toEqual({ roleId: role().id }),
  );
  answer.release();

  expect(await screen.findByRole("alertdialog")).toHaveTextContent(
    "Terlalu banyak percobaan. Coba lagi 12 menit lagi.",
  );
  expect(sent).toHaveBeenCalledTimes(1);
});

test("only the person of the question is removed, once, and by a name as text", async () => {
  const markup = { ...intan, name: "Intan <b>Permata</b>" };
  team.people = [bagas, markup, ownRecord()];
  const answer = hold();
  const list = hold();
  answerChange(`DELETE /staff/${intan.id}`, async () => {
    await answer.released;
    apiServer.use(
      http.get("/api/platform/staff", async () => {
        await list.released;
        return ok([bagas, dimas, ownRecord()], { total: 3 });
      }),
    );
    return ok(null);
  });
  const { user } = await openStaff();
  await choose(user, markup, "Hapus staf");
  expect(
    screen.getByRole("alertdialog", { name: "Hapus Intan <b>Permata</b>?" }),
  ).toHaveAccessibleDescription(
    /^Intan langsung keluar dan tidak bisa masuk lagi\./,
  );

  // Another Owner invites somebody, who takes the place of the row.
  team.people = [bagas, dimas, markup, ownRecord()];
  window.dispatchEvent(new Event("visibilitychange"));
  await screen.findByText(dimas.email);
  pressTwice(question().getByRole("button", { name: "Hapus staf" }));
  await user.keyboard("{Escape}");
  expect(question().getByRole("button", { name: "Batal" })).toBeDisabled();
  answer.release();

  await screen.findByText("Intan <b>Permata</b> sudah dihapus");
  expect(sent.mock.calls).toEqual([[`DELETE /staff/${intan.id}`, undefined]]);
  await waitFor(() => expect(menuButton(markup)).toHaveFocus());
  list.release();
  // The button goes away with the row.
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
  expect(screen.queryByText(intan.email)).not.toBeInTheDocument();
});

test("a removal says that it ends an access that came after the list", async () => {
  const { user } = await openStaff();
  await choose(user, dimas, "Hapus staf");

  expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
    /langsung keluar kalau sudah masuk/,
  );
});

test.each([
  {
    action: "Ubah staf",
    change: `PATCH /staff/${intan.id}`,
    button: "Simpan perubahan",
  },
  {
    action: "Kirim link baru",
    change: `POST /staff/${intan.id}/setup-link`,
    button: "Kirim link",
  },
  {
    action: "Hapus staf",
    change: `DELETE /staff/${intan.id}`,
    button: "Hapus staf",
  },
] as const)(
  "somebody whom another Owner has removed closes the dialog: $action",
  async ({ action, change, button }) => {
    const { user } = await openStaff();
    await choose(user, intan, action);
    answerChange(change, () => fail(404, "E-700004"));
    team.people = [bagas, dimas, ownRecord()];

    await user.click(screen.getByRole("button", { name: button }));

    await screen.findByText("Data ini sudah tidak ada");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText(intan.email)).not.toBeInTheDocument(),
    );
  },
);

const own = `/staff/${session().staffId}`;
test.each([
  {
    action: "Ubah staf",
    change: `PATCH ${own}`,
    button: "Simpan perubahan",
    next: "Jadikan staf aktif lain Owner dulu, baru ganti peranmu.",
  },
  {
    action: "Kirim link baru",
    change: `POST ${own}/setup-link`,
    button: "Kirim link",
    next: "Jadikan staf aktif lain Owner dulu, baru kirim link baru.",
  },
  {
    action: "Hapus staf",
    change: `DELETE ${own}`,
    button: "Hapus staf",
    next: "Jadikan staf aktif lain Owner dulu, baru hapus akunmu.",
  },
] as const)(
  "the last Owner reads why this is refused: $action",
  async ({ action, change, button, next }) => {
    answerChange(change, () => fail(409, "E-700005"));
    const { user } = await openStaff();
    await choose(user, ownRecord(), action);

    await user.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      `Kamu Owner aktif satu-satunya${next}`,
    );
  },
);

test("a role that was refused loses nothing, and the next one warns again", async () => {
  answerChange(`PATCH ${own}`, () => fail(409, "E-700005"));
  const { user } = await openStaff();
  await choose(user, ownRecord(), "Ubah staf");
  const roleField = () => dialog().getByRole("button", { name: /Peran/ });
  const pick = async (name: string) => {
    await user.click(roleField());
    await user.click(screen.getByRole("option", { name }));
  };
  await pick("Keuangan");
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));
  await dialog().findByRole("alert");
  expect(roleField()).not.toHaveAccessibleDescription();

  await pick("Dukungan");
  expect(roleField()).toHaveAccessibleDescription(
    /^Kamu langsung tidak bisa lagi /,
  );
});

test("another role names what the person loses, and is all that is sent", async () => {
  answerChange(`PATCH /staff/${bagas.id}`, () => ok(bagas));
  const { user } = await openStaff();
  await choose(user, bagas, "Ubah staf");
  const roleField = () => dialog().getByRole("button", { name: /Peran/ });
  expect(roleField()).toHaveAccessibleDescription(/^Peran baru langsung /);

  await user.click(roleField());
  await user.click(screen.getByRole("option", { name: "Dukungan" }));
  expect(roleField()).toHaveAccessibleDescription(
    "Dia tidak bisa lagi melihat tagihan, menandai tagihan lunas, dan melihat riwayat aktivitas, mulai dari halaman berikutnya yang dia buka.",
  );
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  await screen.findByText("Data Bagas Prakoso sudah disimpan");
  expect(sent.mock.calls).toEqual([
    [`PATCH /staff/${bagas.id}`, { roleId: supportRole.id }],
  ]);
});

test("a change that may be saved is taken back in full", async () => {
  const change = `PATCH /staff/${bagas.id}` as const;
  answerChange(change, () => HttpResponse.error());
  const { user } = await openStaff();
  await choose(user, bagas, "Ubah staf");
  const pick = async (name: string) => {
    await user.click(dialog().getByRole("button", { name: /Peran/ }));
    await user.click(screen.getByRole("option", { name }));
  };
  const save = () => dialog().getByRole("button", { name: "Simpan perubahan" });
  const nameField = dialog().getByRole("textbox", { name: "Nama" });
  await user.type(nameField, " Putra");
  await pick("Owner");
  await user.click(save());
  await dialog().findByRole("alert");

  // A clear refusal does not tell what became of the first try.
  answerChange(change, () => fail(429, "E-100007", { retryAfterSeconds: 60 }));
  await user.click(save());
  await dialog().findByText(/^Terlalu banyak percobaan\./);

  answerChange(change, () => ok(bagas));
  await user.clear(nameField);
  await user.type(nameField, bagas.name);
  await pick("Keuangan");
  await user.click(save());

  await screen.findByText("Data Bagas Prakoso sudah disimpan");
  expect(sent).toHaveBeenLastCalledWith(change, {
    name: bagas.name,
    roleId: bagas.role.id,
  });
});

test("a change that may be saved is taken back after the dialog was closed", async () => {
  const change = `PATCH /staff/${bagas.id}` as const;
  answerChange(change, () => HttpResponse.error());
  const { user } = await openStaff();
  await choose(user, bagas, "Ubah staf");
  await user.click(dialog().getByRole("button", { name: /Peran/ }));
  await user.click(screen.getByRole("option", { name: "Owner" }));
  const save = () => dialog().getByRole("button", { name: "Simpan perubahan" });
  await user.click(save());
  await dialog().findByRole("alert");
  await user.click(dialog().getByRole("button", { name: "Batal" }));

  // The row still shows the role from before.
  answerChange(change, () => ok(bagas));
  await choose(user, bagas, "Ubah staf");
  await user.click(save());

  await screen.findByText("Data Bagas Prakoso sudah disimpan");
  expect(sent).toHaveBeenLastCalledWith(change, { roleId: bagas.role.id });
});

test("an Owner who gives the role away is out of the page at once", async () => {
  answerChange(`PATCH ${own}`, () => {
    apiServer.use(
      http.get("/api/platform/auth/get-session", () =>
        ok(session({ role: role() })),
      ),
    );
    return ok({ ...ownRecord(), role: role() });
  });
  const { user } = await openStaff();
  await choose(user, ownRecord(), "Ubah staf");
  await user.click(dialog().getByRole("button", { name: /Peran/ }));
  await user.click(screen.getByRole("option", { name: "Keuangan" }));
  expect(
    dialog().getByRole("button", { name: /Peran/ }),
  ).toHaveAccessibleDescription(
    "Kamu langsung tidak bisa lagi mengelola staf dan peran.",
  );

  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  await screen.findByRole("heading", {
    name: "Kamu tidak punya akses ke Staf",
  });
});

test("the filter shows one role from its first page on, and can be taken back", async () => {
  const { user, router } = await openStaff("/staff?page=2");
  team.people = [bagas, ownRecord()];

  await user.click(screen.getByRole("button", { name: /Semua peran/ }));
  await user.click(screen.getByRole("option", { name: "Dukungan" }));
  await screen.findByRole("heading", {
    name: "Belum ada staf dengan peran ini",
  });
  expect(router.state.location.href).toBe(`/staff?roleId=${supportRole.id}`);

  await user.click(screen.getByRole("button", { name: "Lihat semua staf" }));
  await screen.findByText(bagas.email);
  expect(screen.getByRole("main")).toHaveFocus();
  expect(router.state.location.href).toBe("/staff");
});
