import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import type { PlatformRole } from "../../../lib/api/generated/model/index.valibot.ts";
import { apiServer, fail, ok } from "../../../testing/api-server.ts";
import { renderApp } from "../../../testing/render-app.tsx";
import {
  ownerRole,
  ownRecord,
  role,
  staffMember,
  supportRole,
} from "../../../testing/staff.ts";
import { answerChange, sent, serveTeam } from "../../../testing/team-api.ts";

// Of an API that is newer than the console.
const newer = "shops.suspend" as PlatformRole["permissions"][number];
const finance = role();
const bagas = staffMember();
const dimas = staffMember({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d23",
  name: "Dimas Aryanto",
  email: "dimas@example.com",
  hasAccess: false,
});

let team: ReturnType<typeof serveTeam>;

beforeEach(() => {
  team = serveTeam({
    people: [bagas, dimas, ownRecord()],
    roles: [supportRole, finance, ownerRole],
  });
});

async function openRoles() {
  const app = renderApp("/roles");
  await screen.findByRole("rowheader", { name: "Keuangan" });
  return app;
}

async function choose(user: UserEvent, { name }: PlatformRole, action: string) {
  await user.click(screen.getByRole("button", { name: `Aksi untuk ${name}` }));
  await user.click(screen.getByRole("menuitem", { name: action }));
}

const dialog = () => within(screen.getByRole("dialog"));
const box = (name: string) => dialog().getByRole("checkbox", { name });

test("a role shows what it allows and who has it, and Owner cannot be changed", async () => {
  await openRoles();

  const [, ...rows] = screen.getAllByRole("row");
  expect(
    rows.map((row) => {
      const [permissions, people] = within(row).getAllByRole("cell");
      return [permissions?.textContent, people?.textContent];
    }),
  ).toEqual([
    ["—", "Belum dipakai"],
    [
      "Melihat tagihan, menandai tagihan lunas, melihat riwayat aktivitas",
      "2 stafBagas Prakoso, Dimas Aryanto",
    ],
    ["Semua izin, termasuk mengelola staf dan peran", "1 stafRina"],
  ]);
  expect(screen.getAllByRole("button", { name: /^Aksi untuk / })).toHaveLength(
    2,
  );
});

test("the permissions that need the invoices come and go with them", async () => {
  answerChange("POST /roles", () => ok(role({ name: "Auditor" })));
  const { user } = await openRoles();
  await user.click(screen.getByRole("button", { name: "Buat peran" }));
  await user.type(dialog().getByRole("textbox"), "Auditor");

  await user.click(box("Menandai tagihan lunas"));
  expect(box("Menandai tagihan lunas")).not.toBeChecked();
  expect(box("Menandai tagihan lunas")).toHaveAccessibleDescription(
    "Centang Melihat tagihan dulu.",
  );

  await user.click(box("Melihat tagihan"));
  await user.click(box("Menandai tagihan lunas"));
  await user.click(box("Melihat tagihan"));
  expect(box("Menandai tagihan lunas")).not.toBeChecked();

  await user.click(box("Melihat tagihan"));
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(dialog().getByRole("button", { name: "Buat peran" }));

  await screen.findByText("Peran Auditor sudah dibuat");
  expect(sent.mock.calls).toEqual([
    [
      "POST /roles",
      {
        id: expect.any(String) as string,
        name: "Auditor",
        permissions: ["invoices.view", "audit.view"],
      },
    ],
  ]);
});

test("the permission to extend a shop needs the invoices as well", async () => {
  answerChange("POST /roles", () => ok(role({ name: "Dukungan" })));
  const { user } = await openRoles();
  await user.click(screen.getByRole("button", { name: "Buat peran" }));
  await user.type(dialog().getByRole("textbox"), "Dukungan");
  const extend = () => box("Memperpanjang masa coba dan tenggang");
  expect(extend()).toHaveAccessibleDescription("Centang Melihat tagihan dulu.");

  await user.click(box("Melihat tagihan"));
  expect(extend()).toHaveAccessibleDescription(
    "Sekali per toko, paling lama 30 atau 14 hari.",
  );
  await user.click(extend());
  await user.click(dialog().getByRole("button", { name: "Buat peran" }));

  await screen.findByText("Peran Dukungan sudah dibuat");
  expect(sent).toHaveBeenCalledWith("POST /roles", {
    id: expect.any(String) as string,
    name: "Dukungan",
    permissions: ["invoices.view", "tenants.extend"],
  });
});

test("a role for support needs no permission for the invoices", async () => {
  answerChange("POST /roles", () => ok(role({ name: "Dukungan senior" })));
  const { user } = await openRoles();
  await user.click(screen.getByRole("button", { name: "Buat peran" }));
  await user.type(dialog().getByRole("textbox"), "Dukungan senior");

  const support = within(dialog().getByRole("group", { name: "Dukungan" }));
  for (const permission of support.getAllByRole("checkbox")) {
    await user.click(permission);
  }
  expect(
    box("Memperpanjang masa coba dan tenggang"),
  ).toHaveAccessibleDescription("Centang Melihat tagihan dulu.");
  await user.click(dialog().getByRole("button", { name: "Buat peran" }));

  await screen.findByText("Peran Dukungan senior sudah dibuat");
  expect(sent.mock.calls[0]?.[1]).toMatchObject({
    permissions: ["tills.view", "support-access.request"],
  });
});

test("a changed role names who gets it, and keeps what this console does not know", async () => {
  const newerRole = role({ permissions: [...finance.permissions, newer] });
  team.roles = [supportRole, newerRole, ownerRole];
  answerChange(`PATCH /roles/${finance.id}`, () => ok(finance));
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
    "Langsung berlaku untuk 2 staf: Bagas Prakoso dan Dimas Aryanto.",
  );

  await user.click(box("Menandai tagihan lunas"));
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  await screen.findByText("Peran Keuangan sudah disimpan");
  expect(sent.mock.calls).toEqual([
    [
      `PATCH /roles/${finance.id}`,
      {
        permissions: ["invoices.view", "audit.view", newer],
        shownPermissions: newerRole.permissions,
      },
    ],
  ]);
});

test("a permission that this console does not know is said and outlives the invoices", async () => {
  const newerRole = role({ permissions: ["invoices.view", newer] });
  team.roles = [{ ...supportRole, permissions: [newer] }, newerRole, ownerRole];
  answerChange(`PATCH /roles/${finance.id}`, () => ok(finance));
  const { user } = await openRoles();
  expect(screen.getByRole("row", { name: /^Dukungan/ })).toHaveTextContent(
    "Melakukan hal lain yang belum dikenal console ini",
  );

  await choose(user, finance, "Ubah peran");
  expect(
    dialog().getByText(/^Peran ini juga punya izin yang belum dikenal/),
  ).toBeInTheDocument();
  await user.click(box("Melihat tagihan"));
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  await screen.findByText("Peran Keuangan sudah disimpan");
  expect(sent.mock.calls).toEqual([
    [
      `PATCH /roles/${finance.id}`,
      { permissions: [newer], shownPermissions: newerRole.permissions },
    ],
  ]);
});

test("a permission without the invoices it needs can be taken away", async () => {
  team.roles = [supportRole, role({ permissions: ["audit.view"] }), ownerRole];
  answerChange(`PATCH /roles/${finance.id}`, () => ok(finance));
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");

  await user.click(box("Melihat riwayat aktivitas"));
  expect(box("Melihat riwayat aktivitas")).not.toBeChecked();
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  await screen.findByText("Peran Keuangan sudah disimpan");
  expect(sent.mock.calls).toEqual([
    [
      `PATCH /roles/${finance.id}`,
      { permissions: [], shownPermissions: ["audit.view"] },
    ],
  ]);
});

test("a permission that may be saved is taken back", async () => {
  const change = `PATCH /roles/${supportRole.id}` as const;
  answerChange(change, () => {
    team.roles = [
      { ...supportRole, permissions: ["invoices.view"] },
      finance,
      ownerRole,
    ];
    return HttpResponse.error();
  });
  const { user } = await openRoles();
  await choose(user, supportRole, "Ubah peran");
  const save = () => dialog().getByRole("button", { name: "Simpan perubahan" });
  await user.click(box("Melihat tagihan"));
  await user.click(save());
  await dialog().findByRole("alert");

  answerChange(change, () => ok(supportRole));
  await user.click(box("Melihat tagihan"));
  await user.click(save());

  await screen.findByText("Peran Dukungan sudah disimpan");
  // The lost answer hid that the first try was saved.
  expect(sent.mock.calls).toEqual([
    [change, { permissions: ["invoices.view"], shownPermissions: [] }],
    [change, { permissions: [], shownPermissions: ["invoices.view"] }],
  ]);
});

test("a permission that another Owner took away does not come back", async () => {
  const change = `PATCH /roles/${finance.id}` as const;
  answerChange(change, () => ok(finance));
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  team.roles = [
    supportRole,
    { ...finance, permissions: ["invoices.view", "audit.view"] },
    ownerRole,
  ];
  const save = () => dialog().getByRole("button", { name: "Simpan perubahan" });
  await user.type(dialog().getByRole("textbox"), " Pusat");
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());

  expect(await dialog().findByRole("alert")).toHaveTextContent(
    /^Izin peran ini baru saja diubah Owner lain/,
  );
  expect(sent).not.toHaveBeenCalled();
  expect(box("Menandai tagihan lunas")).not.toBeChecked();
  expect(box("Melihat riwayat aktivitas")).toBeChecked();
  expect(dialog().getByRole("textbox")).toHaveValue("Keuangan Pusat");

  // After a lost answer nobody knows whether these are still the permissions.
  answerChange(change, () => HttpResponse.error());
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());
  await dialog().findByText(/^Tidak bisa terhubung ke Lumio\./);
  expect(dialog().getAllByRole("alert")).toHaveLength(1);

  answerChange(change, () => ok(finance));
  await user.click(save());
  await screen.findByText("Peran Keuangan sudah disimpan");
  const both = {
    name: "Keuangan Pusat",
    permissions: ["invoices.view"],
    shownPermissions: ["invoices.view", "audit.view"],
  };
  expect(sent.mock.calls).toEqual([
    [change, both],
    [change, both],
  ]);
});

const financeChange = `PATCH /roles/${finance.id}` as const;
const save = () => dialog().getByRole("button", { name: "Simpan perubahan" });

/** Another Owner does this between the check and the save. */
function refuseAfter(meanwhile: () => void) {
  answerChange(financeChange, () => {
    meanwhile();
    // By hand, because the contract v0.2.0 does not have the code.
    const error = {
      code: "E-700018",
      field: "shownPermissions",
      message: "The request failed.",
    };
    return HttpResponse.json(
      { success: false, message: "", meta: {}, errors: [error], result: null },
      { status: 409 },
    );
  });
}

test("a role that changed during the save is shown and asked again", async () => {
  const now: PlatformRole["permissions"] = ["invoices.view", "audit.view"];
  refuseAfter(() => {
    team.roles = [supportRole, { ...finance, permissions: now }, ownerRole];
  });
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  await user.type(dialog().getByRole("textbox"), " Pusat");
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());

  expect(await dialog().findByRole("alert")).toHaveTextContent(
    /^Izin peran ini baru saja diubah Owner lain/,
  );
  expect(box("Menandai tagihan lunas")).not.toBeChecked();
  expect(box("Melihat riwayat aktivitas")).toBeChecked();
  expect(dialog().getByRole("textbox")).toHaveValue("Keuangan Pusat");
  expect(dialog().getByRole("textbox")).toHaveFocus();

  answerChange(financeChange, () => ok(finance));
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());
  await screen.findByText("Peran Keuangan sudah disimpan");
  const name = "Keuangan Pusat";
  expect(sent.mock.calls).toEqual([
    [
      financeChange,
      {
        name,
        permissions: ["invoices.view", "invoices.mark-paid"],
        shownPermissions: finance.permissions,
      },
    ],
    [
      financeChange,
      { name, permissions: ["invoices.view"], shownPermissions: now },
    ],
  ]);
});

test("a role that changed and changed back shows its own permissions", async () => {
  refuseAfter(() => {});
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());

  await dialog().findByText(/^Izin peran ini baru saja diubah Owner lain/);
  expect(box("Melihat riwayat aktivitas")).toBeChecked();
});

test("a role that went away during the save ends the change", async () => {
  refuseAfter(() => {
    team.roles = [supportRole, ownerRole];
  });
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());

  await screen.findByText("Data ini sudah tidak ada");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(sent).toHaveBeenCalledTimes(1);
});

test("a role that cannot be read after the refusal is not overwritten", async () => {
  let isOffline = false;
  apiServer.use(
    http.get("/api/platform/roles", () =>
      isOffline ? HttpResponse.error() : undefined,
    ),
  );
  refuseAfter(() => {
    team.roles = [
      supportRole,
      { ...finance, permissions: ["invoices.view"] },
      ownerRole,
    ];
    isOffline = true;
  });
  const { user } = await openRoles();
  await choose(user, finance, "Ubah peran");
  await user.click(box("Melihat riwayat aktivitas"));
  await user.click(save());
  await dialog().findByText(/^Tidak bisa terhubung ke Lumio\./);
  expect(box("Melihat riwayat aktivitas")).not.toBeChecked();

  isOffline = false;
  await user.click(save());
  await dialog().findByText(/^Izin peran ini baru saja diubah Owner lain/);
  expect(box("Menandai tagihan lunas")).not.toBeChecked();
  expect(sent).toHaveBeenCalledTimes(1);
});

test("a name that another role has is said beside the field", async () => {
  answerChange(`PATCH /roles/${supportRole.id}`, () => fail(409, "E-700008"));
  const { user } = await openRoles();
  await choose(user, supportRole, "Ubah peran");
  const name = dialog().getByRole("textbox");
  await user.clear(name);
  await user.type(name, "keuangan{Enter}");

  await waitFor(() =>
    expect(name).toHaveAccessibleDescription(
      "Peran Keuangan sudah ada. Pakai nama lain.",
    ),
  );
  expect(sent.mock.calls).toEqual([
    [`PATCH /roles/${supportRole.id}`, { name: "keuangan" }],
  ]);
});

test("a new role cannot take a name that is there or was just taken", async () => {
  answerChange("POST /roles", () => fail(409, "E-700008"));
  const { user } = await openRoles();
  await user.click(screen.getByRole("button", { name: "Buat peran" }));
  const name = dialog().getByRole("textbox");
  await user.type(name, "KEUANGAN{Enter}");
  await waitFor(() =>
    expect(name).toHaveAccessibleDescription(
      "Peran Keuangan sudah ada. Pakai nama lain.",
    ),
  );

  // Another Owner made it after the list was read.
  await user.clear(name);
  await user.type(name, "Auditor{Enter}");
  await waitFor(() =>
    expect(name).toHaveAccessibleDescription(
      "Peran Auditor sudah ada. Pakai nama lain.",
    ),
  );
});

test.each([
  ["Ubah peran", "PATCH", "Simpan perubahan"],
  ["Hapus peran", "DELETE", "Hapus peran"],
] as const)(
  "%s ends when the role is gone meanwhile",
  async (action, method, send) => {
    answerChange(`${method} /roles/${supportRole.id}`, () => {
      team.roles = [finance, ownerRole];
      return fail(404, "E-700007");
    });
    const { user } = await openRoles();
    await choose(user, supportRole, action);
    await user.click(screen.getByRole("button", { name: send }));

    await screen.findByText("Data ini sudah tidak ada");
    await waitFor(() =>
      expect(
        screen.queryByRole("rowheader", { name: "Dukungan" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: send }),
    ).not.toBeInTheDocument();
  },
);

test("a role in use shows who has it instead of the question", async () => {
  const { user } = await openRoles();
  await choose(user, finance, "Hapus peran");

  expect(
    screen.getByRole("dialog", { name: "Keuangan masih dipakai 2 staf" }),
  ).toBeInTheDocument();
  expect(
    within(screen.getByRole("list")).getAllByRole("listitem"),
  ).toHaveLength(2);
});

test("a role that somebody got meanwhile goes once nobody has it", async () => {
  answerChange(`DELETE /roles/${supportRole.id}`, () => fail(409, "E-700009"));
  const { user } = await openRoles();
  await choose(user, supportRole, "Hapus peran");
  const confirm = { name: "Hapus peran" };
  const moved = { ...bagas, role: supportRole };
  team.people = [moved, dimas, ownRecord()];
  await user.click(screen.getByRole("button", confirm));
  await screen.findByRole("dialog", { name: "Dukungan masih dipakai 1 staf" });

  answerChange(`PATCH /staff/${bagas.id}`, () => {
    team.people = [bagas, dimas, ownRecord()];
    return ok(bagas);
  });
  await user.click(
    dialog().getByRole("button", { name: "Ubah peran Bagas Prakoso" }),
  );
  await user.click(dialog().getByRole("button", { name: /Dukungan/ }));
  await user.click(screen.getByRole("option", { name: "Keuangan" }));
  await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));

  // The red button does not appear by itself where another one was.
  await screen.findByRole("dialog", {
    name: "Dukungan sudah tidak dipakai staf",
  });
  expect(screen.queryByRole("button", confirm)).not.toBeInTheDocument();
  await user.click(dialog().getByRole("button", { name: "Tutup" }));
  await choose(user, supportRole, "Hapus peran");
  const question = screen.getByRole("alertdialog", {
    name: "Hapus peran Dukungan?",
  });
  // The refusal from before is over.
  expect(within(question).queryByRole("alert")).not.toBeInTheDocument();
  answerChange(`DELETE /roles/${supportRole.id}`, () => {
    team.roles = [finance, ownerRole];
    return ok(null);
  });
  await user.click(screen.getByRole("button", confirm));

  await screen.findByText("Peran Dukungan sudah dihapus");
  // The button that opened the question went away with the row.
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

test("a refusal asks the API who has the role", async () => {
  answerChange(`DELETE /roles/${supportRole.id}`, () => fail(409, "E-700009"));
  // The list of the page ends before the person who has the role.
  apiServer.use(
    http.get("/api/platform/staff", ({ request }) => {
      const roleId = new URL(request.url).searchParams.get("roleId");
      return roleId === supportRole.id
        ? ok([{ ...bagas, role: supportRole }], { total: 1 })
        : ok([dimas, ownRecord()], { total: 201 });
    }),
  );
  const { user } = await openRoles();
  await choose(user, supportRole, "Hapus peran");
  await user.click(screen.getByRole("button", { name: "Hapus peran" }));

  await screen.findByRole("dialog", { name: "Dukungan masih dipakai 1 staf" });
  expect(
    dialog().getByRole("button", { name: "Ubah peran Bagas Prakoso" }),
  ).toBeInTheDocument();

  // The next dialog starts from the list of the page again.
  await user.click(dialog().getByRole("button", { name: "Tutup" }));
  await choose(user, supportRole, "Hapus peran");
  expect(
    screen.getByRole("alertdialog", { name: "Hapus peran Dukungan?" }),
  ).toBeInTheDocument();
});

test("a refusal says when the people with the role cannot be read", async () => {
  answerChange(`DELETE /roles/${supportRole.id}`, () => fail(409, "E-700009"));
  apiServer.use(
    http.get("/api/platform/staff", ({ request }) =>
      new URL(request.url).searchParams.has("roleId")
        ? fail(403, "E-110011")
        : undefined,
    ),
  );
  const { user } = await openRoles();
  await choose(user, supportRole, "Hapus peran");
  await user.click(screen.getByRole("button", { name: "Hapus peran" }));

  const question = within(screen.getByRole("alertdialog"));
  expect(
    await question.findByText(/^Peranmu baru saja berubah/),
  ).toBeInTheDocument();
  expect(
    question.getByText(/^Peran ini baru saja dipakai staf lain/),
  ).toBeInTheDocument();
});

test("a lost change of a person is known after the refusal is closed", async () => {
  answerChange(`DELETE /roles/${supportRole.id}`, () => fail(409, "E-700009"));
  const { user } = await openRoles();
  await choose(user, supportRole, "Hapus peran");
  team.people = [{ ...bagas, role: supportRole }, dimas, ownRecord()];
  await user.click(screen.getByRole("button", { name: "Hapus peran" }));
  const edit = { name: "Ubah peran Bagas Prakoso" };
  await user.click(await screen.findByRole("button", edit));

  const change = `PATCH /staff/${bagas.id}` as const;
  answerChange(change, () => HttpResponse.error());
  await user.click(dialog().getByRole("button", { name: /Dukungan/ }));
  await user.click(screen.getByRole("option", { name: "Keuangan" }));
  const save = { name: "Simpan perubahan" };
  await user.click(dialog().getByRole("button", save));
  await dialog().findByRole("alert");
  await user.click(dialog().getByRole("button", { name: "Batal" }));
  await user.click(dialog().getByRole("button", { name: "Tutup" }));

  // The lost change may still arrive, so the old role is sent again.
  answerChange(change, () => ok({ ...bagas, role: supportRole }));
  await choose(user, supportRole, "Hapus peran");
  await user.click(await screen.findByRole("button", edit));
  await user.click(dialog().getByRole("button", save));
  await screen.findByText("Data Bagas Prakoso sudah disimpan");
  expect(sent).toHaveBeenLastCalledWith(change, { roleId: supportRole.id });
});
