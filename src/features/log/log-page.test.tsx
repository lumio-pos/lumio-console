import { focusManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import type {
  PlatformAuditActor,
  PlatformAuditEntry,
  PlatformSession,
} from "../../lib/api/generated/model/index.valibot.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { logEntry } from "../../testing/log.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shop, shopDetail } from "../../testing/shops.ts";

type Answer = (asked: Record<string, string>) => Response | Promise<Response>;

const auditor = {
  role: { id: session().role.id, name: "Auditor", isOwner: false },
  permissions: ["invoices.view", "audit.view"],
} satisfies Partial<PlatformSession>;

/** An answer that comes when the test says so. */
function heldAnswer() {
  let resolve: (answer: Response) => void = () => {};
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Opens the log with this API behind it, and keeps what the log asked for. */
function openLog(
  url: string,
  answer: Answer,
  {
    who = session(),
    actors = [],
  }: { who?: PlatformSession; actors?: PlatformAuditActor[] } = {},
) {
  const asked: Record<string, string>[] = [];
  apiServer.use(
    http.get("/api/platform/auth/get-session", () => ok(who)),
    http.get("/api/platform/audit-actors", () => ok(actors)),
    http.get("/api/platform/tenants", () => ok([shop()], { total: 1 })),
    http.get("/api/platform/audit-entries", ({ request }) => {
      const params = Object.fromEntries(new URL(request.url).searchParams);
      asked.push(params);
      return answer(params);
    }),
  );
  return { asked, ...renderApp(url) };
}

const entries = (
  rows: Partial<PlatformAuditEntry>[],
  meta: { hasMore?: boolean; nextCursor?: string } = { hasMore: false },
) => ok(rows.map(logEntry), meta);

/** The text of each cell of each row below the headings. */
const shownRows = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => [...row.children].map((cell) => cell.textContent));

const loadMore = () =>
  screen.getByRole("button", { name: "Muat lebih banyak" });
const filter = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`${name}$`) });

test.each([["invoices.view"], ["audit.view"]] as const)(
  "with only %s there is no log, neither in the menu nor at its address",
  async (permission) => {
    const { asked } = openLog("/log", () => entries([]), {
      who: session({ ...auditor, permissions: [permission] }),
    });

    expect(
      await screen.findByRole("heading", {
        name: "Kamu tidak punya akses ke Riwayat aktivitas",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Riwayat aktivitas" }),
    ).not.toBeInTheDocument();
    expect(asked).toEqual([]);
  },
);

test.each([
  { who: session(auditor), links: 2 },
  { who: session({ ...auditor, permissions: ["invoices.view"] }), links: 0 },
])(
  "the page of a shop leads to its log only with both rights: $links links",
  async ({ who, links }) => {
    const { id, name } = shop();
    apiServer.use(
      http.get(`/api/platform/tenants/${id}`, () => ok(shopDetail())),
    );
    const { asked, user } = openLog(`/shops/${id}`, () => entries([{}]), {
      who,
    });
    await screen.findByRole("heading", { level: 1, name });

    // One in the menu and one in the header of the shop.
    const shown = screen.queryAllByRole("link", { name: "Riwayat aktivitas" });
    expect(shown).toHaveLength(links);
    const inHeader = within(screen.getByRole("main")).queryByRole("link", {
      name: "Riwayat aktivitas",
    });
    if (inHeader) {
      await user.click(inHeader);
      await screen.findByRole("rowheader");
      expect(asked).toEqual([{ tenantId: id, limit: "50" }]);
      await waitFor(() => expect(filter("Toko")).toHaveTextContent(name));
    }
  },
);

test("more rows come below from the cursor of the last one, and the focus stays", async () => {
  let isBroken = true;
  const { asked, user } = openLog("/log", ({ cursor }) => {
    if (cursor === undefined) {
      return entries([{ actorName: "Newer" }], {
        hasMore: true,
        nextCursor: "after-newer",
      });
    }
    if (isBroken) return fail(404, "E-100002");
    return entries([{ actorName: "Older" }]);
  });
  await screen.findByRole("rowheader");

  await user.click(loadMore());
  expect(await screen.findByRole("alert")).toHaveTextContent(/gangguan/);
  expect(shownRows()).toHaveLength(1);

  isBroken = false;
  await user.click(loadMore());

  await waitFor(() => expect(shownRows()).toHaveLength(2));
  expect(shownRows().map(([, actor]) => actor)).toEqual(["NNewer", "OOlder"]);
  expect(asked.at(-1)).toEqual({ cursor: "after-newer", limit: "50" });
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  // The button is gone with the last rows.
  expect(screen.queryByText("Muat lebih banyak")).not.toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Riwayat aktivitas" }),
  ).toHaveFocus();
});

test("the filters live in the address, and only they call a removed person removed", async () => {
  const removed = {
    staffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d09",
    name: "Yoga",
    isRemoved: true,
  };
  const { asked, user, router } = openLog(
    "/log?action=staff.sign_out",
    ({ actorStaffId }) => entries(actorStaffId ? [] : [{ actorName: "Yoga" }]),
    { actors: [removed] },
  );
  await screen.findByRole("rowheader");

  await user.click(filter("Staf"));
  await user.click(
    await screen.findByRole("option", { name: "Yoga (sudah dihapus)" }),
  );

  await screen.findByText(
    "Tidak ada kegiatan Yoga dengan jenis “Keluar dari console”.",
  );
  expect(router.state.location.search).toEqual({
    action: "staff.sign_out",
    actorStaffId: removed.staffId,
  });
  expect(asked.at(-1)).toEqual({
    action: "staff.sign_out",
    actorStaffId: removed.staffId,
    limit: "50",
  });

  await user.click(
    within(screen.getByRole("main")).getAllByRole("button", {
      name: "Hapus filter",
    })[0],
  );

  await screen.findByRole("rowheader");
  expect(router.state.location.search).toEqual({});
  expect(shownRows()[0]?.[1]).toBe("YYoga");
});

test.each([
  {
    who: session(),
    offered: 1,
    asks: { action: "staff.sign_in_failed" },
    promise: /^Semua yang dilakukan staf di console\./,
  },
  {
    who: session(auditor),
    offered: 0,
    asks: {},
    promise: /Gagal masuk hanya terlihat oleh Owner\./,
  },
])(
  "only an Owner can pick the failed sign-ins: offered $offered times",
  async ({ who, offered, asks, promise }) => {
    const { asked, user } = openLog(
      "/log?action=staff.sign_in_failed",
      () => entries([{}]),
      { who },
    );
    await screen.findByRole("rowheader");
    expect(asked).toEqual([{ ...asks, limit: "50" }]);
    expect(screen.getByText(promise)).toBeInTheDocument();

    await user.click(filter("Kegiatan"));

    expect(
      screen.getByRole("option", { name: "Masuk ke console" }),
    ).toBeInTheDocument();
    expect(
      screen.queryAllByRole("option", { name: "Gagal masuk" }),
    ).toHaveLength(offered);
  },
);

/** At 00:30 on 24 December in WIB, when it is still the 23rd in UTC. */
function stopTheClock(at = "2026-12-23T17:30:00Z") {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(at) });
  onTestFinished(() => void vi.useRealTimers());
}

test.each([
  ["today", "2026-12-23T17:00:00.000Z", undefined, "Hari ini", "hari ini"],
  [
    "week",
    "2026-12-17T17:00:00.000Z",
    undefined,
    "7 hari terakhir",
    "dalam 7 hari terakhir",
  ],
  [
    "month",
    "2026-11-24T17:00:00.000Z",
    undefined,
    "30 hari terakhir",
    "dalam 30 hari terakhir",
  ],
  [
    "2026-12-03..2026-12-10",
    "2026-12-02T17:00:00.000Z",
    "2026-12-10T17:00:00.000Z",
    "3–10 Des 2026",
    "pada 3–10 Des 2026",
  ],
  [
    "2026-12-31..2026-12-31",
    "2026-12-30T17:00:00.000Z",
    "2026-12-31T17:00:00.000Z",
    "31 Des 2026",
    "pada 31 Des 2026",
  ],
])(
  "the date %s in the address stands for days in WIB",
  async (date, from, to, name, inSentence) => {
    stopTheClock();
    const { asked } = openLog(`/log?date=${date}`, () => entries([]));

    await screen.findByText(`Tidak ada kegiatan ${inSentence}.`);
    expect(filter("Tanggal")).toHaveTextContent(name);
    expect(asked).toEqual([{ from, ...(to && { to }), limit: "50" }]);
  },
);

test.each([
  "yesterday",
  "20261203",
  "2026-12-03",
  "2026-12-10..2026-12-03",
  "2026-02-31..2026-03-03",
  "2026-12-03..2026-12-10..2026-12-11",
  "0000-01-01..2026-12-10",
])("the date %s in the address counts as no choice", async (date) => {
  const { asked } = openLog(`/log?date=${date}`, () => entries([{}]));
  await screen.findByRole("rowheader");

  expect(filter("Tanggal")).toHaveTextContent("Semua tanggal");
  expect(asked).toEqual([{ limit: "50" }]);
});

test("the last days stay the same after midnight until another choice", async () => {
  stopTheClock("2026-12-24T16:59:00Z");
  const { asked, user } = openLog("/log?date=week", ({ cursor }) =>
    entries([{}], cursor ? {} : { hasMore: true, nextCursor: "older" }),
  );
  await screen.findByRole("rowheader");

  vi.setSystemTime(new Date("2026-12-24T17:01:00Z"));
  await user.click(loadMore());
  await waitFor(() => expect(shownRows()).toHaveLength(2));
  const from = "2026-12-17T17:00:00.000Z";
  expect(asked).toEqual([
    { from, limit: "50" },
    { from, cursor: "older", limit: "50" },
  ]);

  await user.click(filter("Tanggal"));
  await user.click(await screen.findByRole("option", { name: "Hari ini" }));
  await waitFor(() =>
    expect(asked.at(-1)).toEqual({
      from: "2026-12-24T17:00:00.000Z",
      limit: "50",
    }),
  );
});

test("two days are picked in a dialog, and the last is not before the first", async () => {
  stopTheClock();
  const { asked, user, router } = openLog("/log", () => entries([{}]));
  await screen.findByRole("rowheader");
  const pickDay = async (field: string, day: string) => {
    await user.click(
      screen.getByRole("button", { name: new RegExp(`^${field}`) }),
    );
    await user.click(await screen.findByRole("button", { name: day }));
  };
  const apply = () =>
    user.click(screen.getByRole("button", { name: "Terapkan" }));

  await user.click(filter("Tanggal"));
  await user.click(
    await screen.findByRole("option", { name: "Pilih tanggal" }),
  );
  await screen.findByRole("dialog", { name: "Pilih tanggal" });
  await apply();
  expect(screen.getByText("Pilih tanggal awalnya.")).toBeInTheDocument();
  expect(screen.getByText("Pilih tanggal akhirnya.")).toBeInTheDocument();

  await pickDay("Dari tanggal", "Kamis, 10 Desember 2026");
  await pickDay("Sampai tanggal", "Kamis, 3 Desember 2026");
  expect(
    screen.getByText("Tanggal ini sebelum tanggal awalnya."),
  ).toBeInTheDocument();
  await apply();
  expect(router.state.location.search).toEqual({});

  await pickDay("Dari tanggal", "Kamis, 3 Desember 2026");
  await pickDay("Sampai tanggal", "Kamis, 10 Desember 2026");
  await apply();

  await waitFor(() =>
    expect(asked.at(-1)).toEqual({
      from: "2026-12-02T17:00:00.000Z",
      to: "2026-12-10T17:00:00.000Z",
      limit: "50",
    }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(router.state.location.search).toEqual({
    date: "2026-12-03..2026-12-10",
  });
  expect(filter("Tanggal")).toHaveTextContent("3–10 Des 2026");

  await user.click(screen.getByRole("button", { name: "Hapus filter" }));
  await waitFor(() => expect(asked.at(-1)).toEqual({ limit: "50" }));
  expect(router.state.location.search).toEqual({});
});

test("a person who is not among the names is still in the sentence", async () => {
  openLog(
    "/log?actorStaffId=0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d09&action=staff.sign_out",
    () => entries([]),
  );

  expect(
    await screen.findByText(
      "Tidak ada kegiatan Staf terpilih dengan jenis “Keluar dari console”.",
    ),
  ).toBeInTheDocument();
});

test("the names for the filters can be read again after a failure", async () => {
  let isBroken = true;
  const { user } = openLog("/log", () => entries([{}]));
  const answer = (result: PlatformAuditActor[]) =>
    isBroken ? fail(400, "E-100008") : ok(result);
  apiServer.use(
    http.get("/api/platform/audit-actors", () =>
      answer([
        {
          staffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d09",
          name: "Yoga",
          isRemoved: false,
        },
      ]),
    ),
  );
  await screen.findByRole("alert");

  isBroken = false;
  await user.click(screen.getByRole("button", { name: "Coba lagi" }));

  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
  await user.click(filter("Staf"));
  expect(
    await screen.findByRole("option", { name: "Yoga" }),
  ).toBeInTheDocument();
});

test("an answer from before is not shown as the log of now", async () => {
  const url = `/log?tenantId=${shop().id}`;
  const later = heldAnswer();
  let reads = 0;
  const { router } = openLog(url, () =>
    ++reads === 1 ? entries([]) : later.promise,
  );
  await screen.findByText("Belum ada kegiatan yang cocok");

  await act(() => router.navigate({ to: "/invoices" }));
  await screen.findByRole("heading", { level: 1, name: "Tagihan" });
  await act(() => router.navigate({ href: url }));
  await screen.findByRole("heading", { level: 1, name: "Riwayat aktivitas" });

  expect(
    screen.queryByText("Belum ada kegiatan yang cocok"),
  ).not.toBeInTheDocument();
  later.resolve(entries([{}]));
  expect(await screen.findByRole("rowheader")).toBeInTheDocument();
});

test("a failure to add rows stays beside its button while the log is read again", async () => {
  onTestFinished(() => focusManager.setFocused(undefined));
  const newest = () =>
    entries([{ actorName: "Newer" }], { hasMore: true, nextCursor: "older" });
  const later = heldAnswer();
  let reread: Response | Promise<Response> = newest();
  const { user } = openLog("/log", ({ cursor }) =>
    cursor ? fail(404, "E-100002") : reread,
  );
  await screen.findByRole("rowheader");
  await user.click(loadMore());
  await screen.findByRole("alert");

  reread = later.promise;
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });

  await screen.findByRole("img", { name: "Memuat" });
  expect(screen.getByText("Muat lebih banyak")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Coba lagi" }),
  ).not.toBeInTheDocument();

  later.resolve(newest());
  await waitFor(() =>
    expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
  );
  expect(loadMore()).toBeInTheDocument();
});

test("older rows are added only below a first page that is up to date", async () => {
  onTestFinished(() => focusManager.setFocused(undefined));
  const comeBack = () => {
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
  };
  const page = (actorName: string) =>
    entries([{ actorName }], { hasMore: true, nextCursor: "older" });
  let next: Response | Promise<Response> = page("Before");
  const { asked, user } = openLog("/log", () => next);
  await screen.findByRole("rowheader");

  const later = heldAnswer();
  next = later.promise;
  comeBack();
  await user.click(loadMore());
  later.resolve(page("Newest"));

  await waitFor(() => expect(shownRows()[0]?.[1]).toBe("NNewest"));
  expect(asked.filter(({ cursor }) => cursor)).toEqual([]);

  next = fail(400, "E-100011");
  comeBack();

  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.queryByText("Muat lebih banyak")).not.toBeInTheDocument();
});

const staff = { name: "Dimas", email: "dimas@example.com" };
const everyAction: [Partial<PlatformAuditEntry>, string][] = [
  [
    { action: "staff.sign_in", details: { factor: "totp" } },
    "Masuk ke consoleKode autentikator",
  ],
  [
    {
      action: "staff.sign_in",
      details: { factor: "recovery_code", clientAddress: "192.0.2.7" },
    },
    "Masuk ke consoleKode pemulihan · 192.0.2.7",
  ],
  [
    {
      action: "staff.sign_in_failed",
      details: { factor: "both", clientAddress: "192.0.2.7" },
    },
    "Gagal masukKata sandi dan kode salah · 192.0.2.7",
  ],
  [
    { action: "staff.sign_in_failed", details: { factor: "password" } },
    "Gagal masukKata sandi salah",
  ],
  [
    { action: "staff.sign_in_failed", details: { factor: "code" } },
    "Gagal masukKode salah",
  ],
  [
    {
      action: "staff.sign_in",
      details: {
        factor: "passkey",
        firstStep: "email",
        clientAddress: "192.0.2.7",
      },
    },
    "Masuk ke consoleKode email · Passkey · 192.0.2.7",
  ],
  [
    {
      action: "staff.sign_in",
      details: { factor: "passkey", firstStep: null },
    },
    "Masuk ke consolePasskey",
  ],
  [
    {
      action: "staff.sign_in",
      details: { factor: "totp", firstStep: "google" },
    },
    "Masuk ke consoleGoogle · Kode autentikator",
  ],
  [
    {
      action: "staff.sign_in_failed",
      details: { factor: "passkey", firstStep: null, endedPasskeys: 2 },
    },
    "Gagal masukPasskey · 2 passkey dihapus",
  ],
  [
    {
      action: "staff.set_up",
      details: { factor: "passkey", clientAddress: "192.0.2.7" },
    },
    "Mengaktifkan akunPasskey · 192.0.2.7",
  ],
  [
    { action: "staff.create_passkey", details: { clientAddress: "192.0.2.7" } },
    "Menambah passkey192.0.2.7",
  ],
  [
    { action: "staff.delete_passkey", details: { clientAddress: "192.0.2.7" } },
    "Menghapus passkey192.0.2.7",
  ],
  [
    { action: "staff.link_google", details: { clientAddress: "192.0.2.7" } },
    "Menghubungkan akun Google192.0.2.7",
  ],
  [{ action: "staff.sign_out" }, "Keluar dari console"],
  [
    { action: "staff.set_up", details: { clientAddress: "192.0.2.7" } },
    "Mengaktifkan akun192.0.2.7",
  ],
  [
    { action: "staff.create", details: { ...staff, roleName: "Keuangan" } },
    "Mengundang Dimasdimas@example.com · Keuangan",
  ],
  [
    {
      action: "staff.update",
      details: {
        name: "Raka",
        before: { roleName: "Keuangan" },
        after: { roleName: "Auditor" },
      },
    },
    "Mengubah peran RakaDari Keuangan jadi Auditor",
  ],
  [
    {
      action: "staff.update",
      details: {
        name: "Raka",
        before: { name: "Raka" },
        after: { name: "Raka N" },
      },
    },
    "Mengubah nama RakaNama dari Raka jadi Raka N",
  ],
  [
    {
      action: "staff.update",
      details: {
        name: "Raka",
        before: { name: "Raka", roleName: "Keuangan" },
        after: { name: "Raka N", roleName: "Auditor" },
      },
    },
    "Mengubah peran RakaDari Keuangan jadi Auditor · Nama dari Raka jadi Raka N",
  ],
  [
    { action: "staff.delete", details: { ...staff, roleName: "Dukungan" } },
    "Menghapus Dimasdimas@example.com · Dukungan",
  ],
  [
    { action: "staff.send_setup_link", details: staff },
    "Mengirim link aktivasi ke Dimasdimas@example.com",
  ],
  [
    { action: "staff.owner_link", details: staff },
    "Membuat link Ownerdimas@example.com",
  ],
  [
    {
      action: "role.create",
      details: {
        name: "Keuangan",
        permissions: ["invoices.view", "invoices.mark-paid"],
      },
    },
    "Membuat peran KeuanganMelihat tagihan, menandai tagihan lunas",
  ],
  [
    {
      action: "role.update",
      details: {
        name: "Auditor",
        before: { permissions: ["invoices.view", "invoices.mark-paid"] },
        after: { permissions: ["invoices.view", "audit.view"] },
      },
    },
    "Mengubah izin peran AuditorDitambah: melihat riwayat aktivitas · Dicabut: menandai tagihan lunas",
  ],
  [
    {
      action: "role.update",
      details: {
        name: "Auditor",
        before: { name: "Auditor" },
        after: { name: "Pemeriksa" },
      },
    },
    "Mengubah nama peran AuditorNama dari Auditor jadi Pemeriksa",
  ],
  [
    {
      action: "role.update",
      details: {
        name: "Auditor",
        before: { name: "Auditor", permissions: ["invoices.view"] },
        after: { name: "Pemeriksa", permissions: [] },
      },
    },
    "Mengubah izin peran AuditorDicabut: melihat tagihan · Nama dari Auditor jadi Pemeriksa",
  ],
  [
    {
      action: "role.delete",
      details: { name: "Sementara", permissions: [] },
    },
    "Menghapus peran SementaraTanpa izin tambahan",
  ],
  [
    {
      action: "invoice.mark_paid",
      invoiceNumber: "INV-100105",
      details: {
        total: 199000,
        paidOn: "2026-12-24",
        reference: "TRF 2412",
      },
    },
    "Menandai INV-100105 lunasRp\u00a0199.000 · diterima 24 Des 2026 · TRF 2412",
  ],
  [
    {
      action: "invoice.mark_paid",
      invoiceNumber: "INV-100106",
      details: { total: 199000, paidOn: "2026-12-24", reference: null },
    },
    "Menandai INV-100106 lunasRp\u00a0199.000 · diterima 24 Des 2026",
  ],
  // From before the console.
  [
    { action: "invoice.mark_paid", invoiceNumber: "INV-100083" },
    "Menandai INV-100083 lunas",
  ],
  [
    {
      action: "tenant.extend",
      details: {
        state: "grace",
        days: 7,
        endsAt: "2027-01-03T03:00:00.000Z",
        reason: "Transfer tertahan di bank",
      },
    },
    "Memperpanjang masa tenggang 7 hariSampai 3 Jan 2027 · Transfer tertahan di bank",
  ],
  [
    {
      action: "tenant.extend",
      details: { state: "trial", days: 14, endsAt: null, reason: "Tablet" },
    },
    "Memperpanjang masa coba 14 hariTablet",
  ],
  [
    { action: "tenant.suspend", details: { reason: "Laporan penipuan" } },
    "Membekukan tokoLaporan penipuan",
  ],
  [
    { action: "tenant.unsuspend", details: { reason: "Sudah selesai" } },
    "Mengaktifkan lagi tokoSudah selesai",
  ],
  [
    { action: "tenant.deleted", actorStaffId: null, actorName: "system" },
    "Menghapus data toko12 bulan setelah toko tidak aktif",
  ],
  [
    { action: "tenant.suspended", details: { reason: ["new"] } },
    "Kegiatan laintenant.suspended",
  ],
];

test("each action has its sentence, also one that a newer API adds", async () => {
  openLog("/log", () => entries(everyAction.map(([entry]) => entry)));
  // The table is there before its rows, and the filter has the same names.
  await screen.findAllByRole("rowheader");

  expect(shownRows().map(([, , sentence]) => sentence)).toEqual(
    everyAction.map(([, sentence]) => sentence),
  );
});

test("the time is the one of WIB, and the actor and the shop are plain text", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  const markup = '<img src=x onerror="alert(1)">';
  openLog("/log", () =>
    entries([
      // 00:30 in WIB, when it is still the day before in UTC.
      {
        at: "2026-12-23T17:30:00.000Z",
        actorName: markup,
        tenantName: markup,
      },
      {
        at: "2026-12-23T16:30:00.000Z",
        actorStaffId: null,
        actorName: "Maya",
      },
      {
        action: "tenant.deleted",
        actorStaffId: null,
        actorName: "system",
      },
      // The name of a deleted shop is not kept.
      {
        action: "tenant.deleted",
        actorStaffId: null,
        actorName: "system",
        tenantId: shop().id,
      },
    ]),
  );
  await screen.findAllByRole("rowheader");

  expect(shownRows().map(([at, actor, , where]) => [at, actor, where])).toEqual(
    [
      ["Hari ini, 00.30", expect.stringContaining(markup), markup],
      ["23 Des 2026, 23.30", "MayaLewat server", "—"],
      ["12 Des 2026, 15.47", "Sistem", "—"],
      ["12 Des 2026, 15.47", "Sistem", `Nama tidak tercatat${shop().id}`],
    ],
  );
  expect(document.querySelector("img[src=x]")).toBeNull();
});

test("support access names the outlet, the days and the end of the consent", async () => {
  const bagus = { actorName: "Bagus", tenantName: "Kopi Senja" };
  const owner = { ...bagus, actorKind: "shop", actorStaffId: null } as const;
  openLog("/log", () =>
    entries([
      {
        ...owner,
        action: "support_access.end",
        details: { staffName: "Intan" },
      },
      {
        ...bagus,
        action: "support_access.open_failed_operation",
        details: {
          errorCode: "E-200003",
          deviceName: "Kasir A",
          outletName: "Kemang",
        },
      },
      {
        ...bagus,
        action: "support_access.list_failed_operations",
        details: { outletName: null },
      },
      {
        ...bagus,
        action: "support_access.open_sale",
        details: { receiptNumber: "SDR-A-000418" },
      },
      {
        ...bagus,
        action: "support_access.list_sales",
        details: {
          outletName: "Kemang",
          businessDateFrom: "2026-12-18",
          businessDateTo: "2026-12-24",
        },
      },
      {
        ...bagus,
        action: "support_access.list_sales",
        details: {
          outletName: null,
          businessDateFrom: "2026-12-24",
          businessDateTo: "2026-12-24",
        },
      },
      {
        ...owner,
        action: "support_access.refuse",
        details: { staffName: "Intan" },
      },
      {
        ...owner,
        action: "support_access.allow",
        details: { staffName: "Intan", expiresAt: "2026-12-25T07:56:00.000Z" },
      },
      {
        ...bagus,
        action: "support_access.request",
        details: { reason: "Kasir A gagal mengirim" },
      },
    ]),
  );

  await screen.findByRole("rowheader", { name: "Mengakhiri akses dukungan" });
  expect(shownRows().map(([, actor, entry]) => [actor, entry])).toEqual([
    ["BagusPemilik toko", "Mengakhiri akses dukungan"],
    ["BBagus", "Membuka operasi gagal E-200003Kasir A · Kemang"],
    ["BBagus", "Membuka daftar operasi gagalSemua outlet"],
    ["BBagus", "Membuka penjualan SDR-A-000418Lewat akses dukungan"],
    ["BBagus", "Membuka daftar penjualanKemang, 18–24 Des 2026"],
    ["BBagus", "Membuka daftar penjualanSemua outlet, 24 Des 2026"],
    ["BagusPemilik toko", "Menolak akses dukunganUntuk Intan"],
    [
      "BagusPemilik toko",
      "Mengizinkan akses dukunganUntuk Intan, sampai 25 Des 2026, 14.56",
    ],
    ["BBagus", "Meminta akses penjualanKasir A gagal mengirim"],
  ]);
});
