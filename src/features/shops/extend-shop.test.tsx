import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { createHandlers, draftShops } from "../../../draft/extend.handlers.ts";
import type { PlatformSession } from "../../lib/api/generated/model/index.valibot.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shopDetail } from "../../testing/shops.ts";

type Person = "Maya Kartika" | "Bagas Prakoso";

/** The body of each extension that arrived. */
const sent = vi.fn<(body: unknown) => void>();

beforeEach(() => {
  // Noon on 24 December in WIB.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  sent.mockClear();
});

/** Maya is an Owner, and Bagas has a role that may extend. */
function openShop(person: Person, shop: keyof typeof draftShops) {
  apiServer.use(...createHandlers({ signedInAs: person }));
  apiServer.use(
    http.post("*/extend", async ({ request }) => {
      sent(await request.clone().json());
      // The next handler answers.
      return undefined;
    }),
  );
  return renderApp(`/shops/${draftShops[shop]}`);
}

type User = ReturnType<typeof openShop>["user"];

const button = (name = "Perpanjang masa tenggang") =>
  screen.findByRole("button", { name });
const dialog = () => within(screen.getByRole("dialog"));
const dateField = () =>
  dialog().getByRole("button", { name: /^Berakhir tanggal/ });
const reasonField = () => dialog().getByRole("textbox", { name: "Alasan" });

async function openDialog(user: User, name?: string) {
  await user.click(await button(name));
  await dialog().findByRole("textbox");
}

/** The calendar opens on today, 24 December. */
async function pickDate(user: User, day: RegExp, monthsAhead = 1) {
  await user.click(dateField());
  for (let month = 0; month < monthsAhead; month++) {
    await user.click(screen.getByRole("button", { name: "Bulan berikutnya" }));
  }
  await user.click(screen.getByRole("button", { name: day }));
}

async function writeReason(user: User, reason: string) {
  await user.click(reasonField());
  await user.paste(reason);
}

/** Somebody does it in another window. */
async function extendElsewhere(days = 7) {
  const response = await fetch(extendPath("grace").slice(1), {
    method: "POST",
    body: JSON.stringify({
      days,
      stateEndsAt: "2026-12-27T03:00:00.000Z",
      reason: "Transfer tertahan",
    }),
  });
  expect(response.ok).toBe(true);
  sent.mockClear();
}

async function submit(user: User) {
  await user.click(dialog().getByRole("button", { name: /Perpanjang/ }));
}

const extendPath = (shop: keyof typeof draftShops) =>
  `*/api/platform/tenants/${draftShops[shop]}/extend`;

test("a role extends a grace period once, and the invoice stays", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
    "Hanya bisa sekali per toko. Selebihnya lewat Owner.",
  );
  expect(dateField()).toHaveAccessibleDescription(
    "Paling lama 10 Jan 2027, ditambah 14 hari.",
  );

  await pickDate(user, /^Minggu, 3 Januari/);
  expect(dialog().getByText("10 hari lagi, ditambah 7 hari")).toBeVisible();
  expect(
    dialog().getByText("Masa aktif tetap dihitung mulai 20 Des 2026."),
  ).toBeVisible();
  await writeReason(user, "Transfer tertahan di bank ");
  await submit(user);

  expect(
    await screen.findByText("Masa tenggang Kedai Mahakam sampai 3 Jan 2027"),
  ).toBeVisible();
  expect(sent.mock.calls).toEqual([
    [
      {
        days: 7,
        stateEndsAt: "2026-12-27T03:00:00.000Z",
        reason: "Transfer tertahan di bank",
      },
    ],
  ]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("7 hari, hari ini oleh Bagas Prakoso")).toBeVisible();
});

test("a role that has extended a shop reads on the button why not again", async () => {
  apiServer.use(...createHandlers({ signedInAs: "Bagas Prakoso" }));
  await extendElsewhere();
  const { user } = renderApp(`/shops/${draftShops.grace}`);

  const used = await button();
  expect(used).toHaveAttribute("aria-disabled", "true");
  await user.click(used);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.tab({ shift: true });
  await user.tab();
  expect(used).toHaveFocus();
  expect(used).toHaveAccessibleDescription(
    "Sudah pernah diperpanjang. Minta Owner kalau perlu lagi.",
  );
});

test("the open invoice of a trial moves with it", async () => {
  const { user } = openShop("Bagas Prakoso", "trial");
  await openDialog(user, "Perpanjang masa coba");
  expect(dialog().getByText("INV-100108 ikut mundur")).toBeVisible();

  await pickDate(user, /^Sabtu, 9 Januari/);
  expect(
    dialog().getByText(/^Jatuh tempo 9 Jan, periode 9 Jan\s?–\s?8 Feb 2027\.$/),
  ).toBeVisible();
  await writeReason(user, "Tablet baru datang");
  await submit(user);

  await screen.findByText("Masa coba Roti Kukus Melati sampai 9 Jan 2027");
  const row = screen.getByRole("row", { name: /INV-100108/ });
  await waitFor(() => expect(row).toHaveTextContent("16 hari lagi"));
});

test("a trial without an invoice says that the first one waits", async () => {
  const { user } = openShop("Bagas Prakoso", "newTrial");

  await openDialog(user, "Perpanjang masa coba");

  expect(dialog().getByText("Belum ada tagihan")).toBeVisible();
});

test("a date over the limit and a missing reason are refused before they are sent", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);

  await submit(user);
  expect(dateField()).toHaveAccessibleDescription("Pilih tanggal berakhirnya.");
  expect(dateField()).toHaveFocus();
  expect(reasonField()).toHaveAccessibleDescription("Tulis alasannya dulu.");

  await pickDate(user, /^Senin, 11 Januari/);
  expect(dateField()).toHaveAccessibleDescription(
    "Paling lama 10 Jan 2027. Lebih dari itu lewat Owner.",
  );
  await user.click(dateField());
  await user.click(screen.getByRole("button", { name: "Bulan sebelumnya" }));
  await user.click(
    screen.getByRole("button", { name: /^Minggu, 27 Desember/ }),
  );
  expect(dateField()).toHaveAccessibleDescription(
    "Pilih tanggal setelah 27 Des 2026.",
  );
  expect(sent).not.toHaveBeenCalled();
});

test("an Owner extends again and beyond the limit", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  expect(dateField()).toHaveAccessibleDescription(
    "Paling lama 19 Jan 2027, supaya tagihannya masih bisa dibayar.",
  );
  await pickDate(user, /^Rabu, 20 Januari/);
  await submit(user);
  expect(dateField()).toHaveAccessibleDescription("Paling lama 19 Jan 2027.");
  await pickDate(user, /^Minggu, 17 Januari/, 0);
  await writeReason(user, "Banjir");
  await submit(user);
  await screen.findByText("Masa tenggang Kedai Mahakam sampai 17 Jan 2027");

  await openDialog(user);

  expect(
    screen.getByRole("dialog", {
      name: "Perpanjang lagi masa tenggang Kedai Mahakam?",
    }),
  ).toBeVisible();
  expect(
    dialog().getByText("21 hari, hari ini oleh Maya Kartika."),
  ).toBeVisible();
});

test("an Owner extends a trial by a year at the most", async () => {
  const { user } = openShop("Maya Kartika", "trial");

  await openDialog(user, "Perpanjang masa coba");

  expect(dateField()).toHaveAccessibleDescription(
    "Paling lama 26 Des 2027, ditambah 365 hari.",
  );
});

test("a grace period that cannot get longer says so on the button", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  await pickDate(user, /^Selasa, 19 Januari/);
  await writeReason(user, "Banjir");
  await submit(user);
  await screen.findByText("Masa tenggang Kedai Mahakam sampai 19 Jan 2027");

  const used = await button();
  expect(used).toHaveAttribute("aria-disabled", "true");
  await user.click(used);
  await user.tab({ shift: true });
  await user.tab();
  expect(used).toHaveAccessibleDescription(
    "Sudah paling lama. Lewat dari ini tagihannya tidak bisa dibayar.",
  );
});

test("a grace period that would end too late can get an earlier date", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 17 Januari/);
  await writeReason(user, "Banjir");
  apiServer.use(http.post(extendPath("grace"), () => fail(409, "E-700025")));

  await submit(user);

  expect(
    await dialog().findByText(
      "Masa tenggangnya jadi terlalu lama. Pilih tanggal yang lebih awal, supaya tagihannya masih bisa dibayar.",
    ),
  ).toBeVisible();
  expect(reasonField()).toHaveValue("Banjir");
});

test("when another Owner has extended to the last day meanwhile, the dialog closes", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 10 Januari/);
  await writeReason(user, "Banjir");
  await extendElsewhere(23);

  await submit(user);

  expect(
    await screen.findByText(
      "Sudah paling lama. Lewat dari ini tagihannya tidak bisa dibayar.",
    ),
  ).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("when somebody has extended meanwhile, a role reads that it is used up", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Banjir");
  await extendElsewhere();

  await submit(user);

  expect(
    await screen.findByText("Toko ini sudah pernah diperpanjang"),
  ).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(await button()).toHaveAttribute("aria-disabled", "true");
});

test.each([
  { shop: "active", role: "a shop that has paid" },
  { shop: "readOnly", role: "a shop that has stopped" },
] as const)("$role has no button", async ({ shop }) => {
  openShop("Maya Kartika", shop);

  await screen.findByRole("region", { name: "Langganan" });

  expect(
    screen.queryByRole("button", { name: /^Perpanjang/ }),
  ).not.toBeInTheDocument();
});

test.each([
  { permissions: ["invoices.view"] as const },
  { permissions: ["tenants.extend"] as const },
])("a role with only $permissions has no button", async ({ permissions }) => {
  openShop("Bagas Prakoso", "grace");
  apiServer.use(
    http.get("*/api/platform/auth/get-session", () =>
      ok(
        session({
          role: { ...session().role, isOwner: false },
          permissions: [...permissions],
        }),
      ),
    ),
  );

  await screen.findByRole("region", { name: "Langganan" });

  expect(
    screen.queryByRole("button", { name: /^Perpanjang/ }),
  ).not.toBeInTheDocument();
});

test("when somebody has extended meanwhile, an Owner picks another date", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 10 Januari/);
  await writeReason(user, "Banjir");
  await extendElsewhere();

  await submit(user);

  expect(
    await dialog().findByText("Toko ini baru saja diperpanjang"),
  ).toBeVisible();
  expect(dialog().getByText("3 Jan 2027")).toBeVisible();
  expect(dateField()).toHaveTextContent("Pilih tanggal");
  expect(reasonField()).toHaveValue("Banjir");
});

test.each([
  { code: "E-700011", status: 404, says: "Toko ini sudah tidak ada" },
  {
    code: "E-700019",
    status: 409,
    says: "Tidak jadi diperpanjang. Toko ini baru saja bayar, atau masanya sudah habis.",
  },
  {
    code: "E-700021",
    status: 403,
    says: "Toko ini sudah pernah diperpanjang",
  },
  { code: "E-700023", status: 409, says: "Toko ini sudah dibekukan" },
] as const)("$code closes the dialog and says why", async (refusal) => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Transfer tertahan");
  apiServer.use(
    http.post(extendPath("grace"), () => fail(refusal.status, refusal.code)),
  );

  await submit(user);

  expect(await screen.findByText(refusal.says)).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

/** What the API has for the shop, after it has refused an old date. */
async function submitTooLate(user: User, answer: () => Response) {
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Transfer tertahan");
  apiServer.use(
    http.post(extendPath("grace"), () => fail(409, "E-700020")),
    http.get(`*/api/platform/tenants/${draftShops.grace}`, answer),
  );
  await submit(user);
}

const movedShop = shopDetail({
  id: draftShops.grace,
  subscription: {
    ...shopDetail().subscription,
    status: {
      state: "grace",
      sellingAllowed: true,
      stateEndsAt: "2026-12-29T03:00:00.000Z",
      changedAt: "2026-12-22T03:00:00.000Z",
      suspendedAt: null,
    },
  },
});

const extendedShop = shopDetail({
  ...movedShop,
  subscription: {
    ...movedShop.subscription,
    status: {
      ...movedShop.subscription.status,
      stateEndsAt: "2027-01-03T03:00:00.000Z",
    },
  },
  lastExtension: {
    days: 7,
    at: "2026-12-24T05:00:00.000Z",
    actorName: "Maya Kartika",
  },
});

test("an end that moved without an extension asks for another date", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");

  await submitTooLate(user, () => ok(movedShop));

  expect(
    await dialog().findByText("Masa toko ini baru saja berubah"),
  ).toBeVisible();
  expect(
    dialog().queryByText("Toko ini baru saja diperpanjang"),
  ).not.toBeInTheDocument();
  expect(dialog().getByText("29 Des 2026")).toBeVisible();
});

test("a shop that was suspended after the refusal says so", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");

  await submitTooLate(user, () =>
    ok({
      ...movedShop,
      suspension: {
        at: "2026-12-24T04:00:00.000Z",
        actorName: "Maya Kartika",
        reason: "Penipuan",
      },
    }),
  );

  expect(await screen.findByText("Toko ini sudah dibekukan")).toBeVisible();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("a refused date stays a failure when the shop cannot be read", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");

  await submitTooLate(user, () => fail(500, "E-100001"));

  expect(
    await dialog().findByText(
      "Halaman ini bermasalah. Muat ulang, lalu coba lagi.",
    ),
  ).toBeVisible();
  expect(reasonField()).toHaveValue("Transfer tertahan");
});

test("a role that lost the permission meanwhile reads it in the dialog", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Transfer tertahan");
  const response = await fetch("/api/platform/auth/get-session");
  const { result } = (await response.json()) as { result: PlatformSession };
  apiServer.use(
    http.post(extendPath("grace"), () => fail(403, "E-110011")),
    http.get("*/api/platform/auth/get-session", () =>
      ok({ ...result, permissions: ["invoices.view"] }),
    ),
  );

  await submit(user);

  await waitFor(() =>
    expect(
      screen.queryByRole("button", {
        name: "Perpanjang masa tenggang",
        hidden: true,
      }),
    ).not.toBeInTheDocument(),
  );
  expect(
    dialog().getByText("Peranmu baru saja berubah. Muat ulang halaman ini."),
  ).toBeVisible();
});

test("the limit is named to a person who is no Owner any more", async () => {
  const { user } = openShop("Maya Kartika", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 17 Januari/);
  await writeReason(user, "Banjir");
  apiServer.use(http.post(extendPath("grace"), () => fail(403, "E-700022")));

  await submit(user);

  expect(
    await dialog().findByText(
      "Paling lama 10 Jan 2027. Lebih dari itu lewat Owner.",
    ),
  ).toBeVisible();
});

test("an extension whose answer got lost is not sent twice", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Transfer tertahan");
  let isLost = false;
  apiServer.use(
    http.post(extendPath("grace"), async ({ request }) => {
      if (isLost) return undefined;
      isLost = true;
      await fetch(request);
      return HttpResponse.error();
    }),
  );

  await submit(user);

  expect(
    await screen.findByText("Masa tenggang Kedai Mahakam sampai 3 Jan 2027"),
  ).toBeVisible();
  expect(sent).toHaveBeenCalledOnce();
});

test("an extension that did not arrive can be sent again", async () => {
  const { user } = openShop("Bagas Prakoso", "grace");
  await openDialog(user);
  await pickDate(user, /^Minggu, 3 Januari/);
  await writeReason(user, "Transfer tertahan");
  apiServer.use(
    http.post(extendPath("grace"), () => HttpResponse.error(), { once: true }),
  );
  await submit(user);
  await dialog().findByText(
    "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  );

  await submit(user);

  expect(
    await screen.findByText("Masa tenggang Kedai Mahakam sampai 3 Jan 2027"),
  ).toBeVisible();
});

test.each([
  { person: "Maya Kartika", code: "E-700020", status: 409, day: /^Minggu, 3 / },
  {
    person: "Bagas Prakoso",
    code: "E-700021",
    status: 403,
    day: /^Minggu, 3 /,
  },
  { person: "Bagas Prakoso", code: "E-700021", status: 403, day: /^Rabu, 6 / },
] as const)(
  "a lost try that went through counts as done when $person gets $code for $day",
  async ({ person, code, status, day }) => {
    const { user } = openShop(person, "grace");
    await openDialog(user);
    await pickDate(user, /^Minggu, 3 Januari/);
    await writeReason(user, "Transfer tertahan");
    const isLost = { answer: true };
    apiServer.use(
      http.post(extendPath("grace"), () =>
        isLost.answer ? HttpResponse.error() : fail(status, code),
      ),
      http.get(`*/api/platform/tenants/${draftShops.grace}`, () =>
        isLost.answer ? HttpResponse.error() : ok(extendedShop),
      ),
    );
    await submit(user);
    await dialog().findByText(/^Tidak bisa terhubung/);
    isLost.answer = false;

    // The calendar opens on the picked month.
    await pickDate(user, day, 0);
    await submit(user);

    expect(
      await screen.findByText(/^Masa tenggang .+ sampai 3 Jan 2027$/),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  },
);
