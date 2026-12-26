import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import type {
  PlatformInvoice,
  PlatformPermission,
} from "../../lib/api/generated/model/index.valibot.ts";
import type { ErrorCode } from "../../lib/api/request.ts";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { invoice, paidInvoice } from "../../testing/invoices.ts";
import { renderApp } from "../../testing/render-app.tsx";
import { session } from "../../testing/session.ts";
import { shop, shopDetail } from "../../testing/shops.ts";

const SESSION = "/api/platform/auth/get-session";
const LIST = "/api/platform/invoices";
const INVOICE = `${LIST}/${invoice().id}`;
const permissions: PlatformPermission[] = [
  "invoices.view",
  "invoices.mark-paid",
];

/** What the API has, which can differ from what the page read before. */
let stored: PlatformInvoice;
/** The body of each payment that arrived. */
const sent = vi.fn<(body: unknown) => void>();
const readInvoice = vi.fn<() => Response>();

/** The API answers a payment like this, instead of taking it. */
function answerPayment(answer: () => Response | Promise<Response>) {
  apiServer.use(
    http.post(`${INVOICE}/mark-paid`, async ({ request }) => {
      sent(await request.json());
      return answer();
    }),
  );
}

beforeEach(() => {
  // Noon on 24 December in WIB.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T05:00:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  stored = invoice();
  sent.mockClear();
  readInvoice.mockReset().mockImplementation(() => ok(stored));
  apiServer.use(
    http.get(SESSION, () => ok(session({ permissions }))),
    http.get(LIST, () => {
      const open = stored.status === "open" ? [stored] : [];
      return ok(open, { total: open.length });
    }),
    http.get(INVOICE, () => readInvoice()),
  );
  answerPayment(() => {
    stored = paidInvoice();
    return ok(stored);
  });
});

const listButton = { name: "Tandai lunas INV-100112" };
/** The open dialog hides the page behind it from a screen reader. */
const coveredListButton = () =>
  screen.queryByRole("button", { ...listButton, hidden: true });
const dialog = () => within(screen.getByRole("dialog"));
const dateField = () =>
  dialog().getByRole("button", { name: /^Tanggal transfer diterima/ });
const reference = () =>
  dialog().getByRole("textbox", { name: "Referensi bank" });
const submit = () => dialog().getByRole("button", { name: /Tandai lunas/ });

async function openDialog(url = "/invoices") {
  const app = renderApp(url);
  // A second try to read comes at once.
  app.queryClient.setDefaultOptions({
    queries: { ...app.queryClient.getDefaultOptions().queries, retryDelay: 0 },
  });
  await app.user.click(await screen.findByRole("button", listButton));
  await dialog().findByRole("textbox");
  return app;
}

type User = Awaited<ReturnType<typeof openDialog>>["user"];

async function pickDate(user: User, name: RegExp) {
  await user.click(dateField());
  await user.click(screen.getByRole("button", { name }));
}

async function fillIn(user: User) {
  await pickDate(user, /23 Desember/);
  await user.click(reference());
  await user.paste("BCA 2312 0450");
}

const payment = {
  total: 873032,
  paidOn: "2026-12-23",
  reference: "BCA 2312 0450",
};

test("a double click pays once, says so, and reads the list again", async () => {
  const { user } = await openDialog();
  await fillIn(user);

  // The second one comes before the page could turn the button off.
  const button = submit();
  act(() => {
    button.click();
    button.click();
  });

  expect(
    await screen.findByText("INV-100112 dari Kopi Senja sudah lunas"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    await screen.findByRole("heading", { name: "Semua tagihan sudah lunas" }),
  ).toBeInTheDocument();
  expect(sent.mock.calls).toEqual([[payment]]);
  // The button that opened the dialog is gone.
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

test("Enter in a field pays once too, however often it is pressed", async () => {
  const answer = hold();
  answerPayment(async () => {
    await answer.released;
    return ok(paidInvoice());
  });
  const { user } = await openDialog();
  await fillIn(user);

  await user.keyboard("{Enter}{Enter}");
  await waitFor(() => expect(sent).toHaveBeenCalled());
  await user.keyboard("{Enter}");
  answer.release();

  await screen.findByText(/ dari Kopi Senja sudah lunas$/);
  expect(sent).toHaveBeenCalledTimes(1);
});

test("the dialog cannot be closed while it sends", async () => {
  const answer = hold();
  answerPayment(async () => {
    await answer.released;
    return ok(paidInvoice());
  });
  const { user } = await openDialog();
  await fillIn(user);
  await user.click(submit());

  await user.keyboard("{Escape}");
  expect(dialog().getByRole("button", { name: "Batal" })).toBeDisabled();

  answer.release();
  await screen.findByText(/ dari Kopi Senja sudah lunas$/);
});

test("the dialog shows the amount of now and pays that one", async () => {
  const app = renderApp("/invoices");
  const button = await screen.findByRole("button", listButton);
  // An outlet was added after the list was read.
  stored = invoice({ total: 1072032 });
  await app.user.click(button);

  expect(await dialog().findByText("Rp 1.072.032")).toBeInTheDocument();
  expect(dialog().getByRole("alert")).toHaveTextContent(
    "Total tagihan baru saja berubahTadinya Rp 873.032. Cocokkan lagi transfernya.",
  );
  await fillIn(app.user);
  await app.user.click(submit());
  await screen.findByText(/ dari Kopi Senja sudah lunas$/);
  expect(sent.mock.calls).toEqual([[{ ...payment, total: 1072032 }]]);
});

test("a total that changed meanwhile is shown and needs a second confirmation", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  stored = invoice({ total: 1072032 });
  answerPayment(() => fail(409, "E-700014"));

  await user.click(submit());

  expect(await dialog().findByText("Rp 1.072.032")).toBeInTheDocument();
  expect(dialog().getByRole("alert")).toHaveTextContent("Tadinya Rp 873.032.");
  // Where the date is asked for again, so that the second half of a double
  // click does not confirm a total that nobody has read.
  await waitFor(() => expect(dateField()).toHaveFocus());
  expect(dateField()).toHaveAccessibleName(/Pilih tanggal$/);
  answerPayment(() => ok(paidInvoice()));
  await user.click(submit());
  expect(sent.mock.calls).toEqual([[payment]]);

  await pickDate(user, /23 Desember/);
  await user.click(submit());
  await screen.findByText(/ dari Kopi Senja sudah lunas$/);
  expect(sent.mock.calls).toEqual([
    [payment],
    [{ ...payment, total: 1072032 }],
  ]);
});

test("the dialog also shows the name on the invoice of a shop that was renamed", async () => {
  stored = invoice({ buyerName: "Warung Senja" });
  await openDialog();

  expect(dialog().getByText("Toko").nextElementSibling).toHaveTextContent(
    /^Kopi SenjaDi tagihan: Warung Senja$/,
  );
});

test("the dialog shows one name of a shop that kept it", async () => {
  await openDialog();

  expect(dialog().getByText("Toko").nextElementSibling).toHaveTextContent(
    /^Kopi Senja$/,
  );
});

/** From the day of the transfer, 28 December. */
const moved = {
  periodStart: "2026-12-27T17:00:00.000Z",
  periodEnd: "2027-01-27T17:00:00.000Z",
};

test("a payment that moves the period says the new one", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => ok(paidInvoice(moved)));

  await user.click(submit());

  expect(
    await screen.findByText(
      "INV-100112 dari Kopi Senja sudah lunas. Periode menjadi 28 Des 2026–27 Jan 2027.",
    ),
  ).toBeInTheDocument();
});

test("a payment whose answer got lost says the new period too", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => {
    stored = paidInvoice(moved);
    return HttpResponse.error();
  });

  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 sudah lunas" }),
  ).toHaveAccessibleDescription(
    "Jawaban server tadi tidak sampai, tapi pembayarannya sudah tercatat. Periode menjadi 28 Des 2026–27 Jan 2027.",
  );
});

test("an invoice that somebody else has marked paid shows that payment", async () => {
  const { user } = await openDialog();
  await pickDate(user, /24 Desember/);
  await user.click(reference());
  await user.paste("BCA 2412 0093");
  stored = paidInvoice();
  answerPayment(() => fail(409, "E-700013"));

  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 sudah lunas" }),
  ).toHaveAccessibleDescription(
    "Pembayaran ini sudah dicatat lebih dulu. Tidak ada yang berubah.",
  );
  // The button that was pressed is gone.
  expect(screen.getByRole("dialog")).toHaveFocus();
  expect(dialog().getByText("23 Des 2026")).toBeInTheDocument();
  expect(dialog().getByText("BCA 2312 0450")).toBeInTheDocument();
  expect(sent).toHaveBeenCalledTimes(1);

  await user.click(dialog().getByRole("button", { name: "Tutup" }));
  await waitFor(() =>
    expect(screen.queryByRole("button", listButton)).not.toBeInTheDocument(),
  );
});

const unclearAnswers = [
  { answer: "no answer", respond: () => HttpResponse.error() },
  {
    answer: "a page of the proxy",
    respond: () => new HttpResponse("<h1>502</h1>", { status: 502 }),
  },
  {
    answer: "an error of the server",
    respond: () => fail(500, "E-100001"),
  },
];

test.each(unclearAnswers)(
  "after $answer the invoice is read again, and nothing is sent again by itself",
  async ({ respond }) => {
    const { user } = await openDialog();
    await fillIn(user);
    readInvoice.mockClear();
    answerPayment(respond);

    await user.click(submit());

    expect(await dialog().findByRole("alert")).toHaveTextContent(
      "Pembayaran mungkin belum tercatat",
    );
    expect(readInvoice).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenCalledTimes(1);

    // The person decides, with what was typed before.
    answerPayment(() => ok(paidInvoice()));
    await user.click(submit());
    await screen.findByText(/ dari Kopi Senja sudah lunas$/);
    expect(sent.mock.calls).toEqual([[payment], [payment]]);
  },
);

test("a payment without an answer for 30 seconds is not sent again by itself", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(async () => {
    await delay("infinite");
    return ok(paidInvoice());
  });
  vi.useFakeTimers({
    toFake: ["Date", "setTimeout", "clearTimeout"],
    shouldAdvanceTime: true,
  });
  // A frame of jsdom that never comes would hold back those of the next tests.
  onTestFinished(() => void vi.runOnlyPendingTimers());

  await user.click(submit());
  await waitFor(() => expect(sent).toHaveBeenCalled());
  await vi.advanceTimersByTimeAsync(30_000);

  expect(await dialog().findByRole("alert")).toHaveTextContent(
    "Pembayaran mungkin belum tercatat",
  );
  expect(sent).toHaveBeenCalledTimes(1);
});

test("a payment that arrived although its answer got lost is not asked for again", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => {
    stored = paidInvoice();
    return HttpResponse.error();
  });

  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 sudah lunas" }),
  ).toHaveAccessibleDescription(
    "Jawaban server tadi tidak sampai, tapi pembayarannya sudah tercatat.",
  );
  expect(
    dialog().queryByRole("button", { name: /Tandai/ }),
  ).not.toBeInTheDocument();
});

test("a payment of somebody else is not taken for the one whose answer got lost", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => {
    stored = paidInvoice({ paymentReference: "BCA 2312 0111" });
    return HttpResponse.error();
  });

  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 sudah lunas" }),
  ).toHaveAccessibleDescription(
    "Pembayaran ini sudah dicatat lebih dulu. Tidak ada yang berubah.",
  );
  expect(dialog().getByText("BCA 2312 0111")).toBeInTheDocument();
});

test("a payment that arrives after the invoice was read again is known as the own one", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => HttpResponse.error());
  await user.click(submit());
  await dialog().findByRole("alert");

  stored = paidInvoice();
  answerPayment(() => fail(409, "E-700013"));
  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 sudah lunas" }),
  ).toHaveAccessibleDescription(
    "Jawaban server tadi tidak sampai, tapi pembayarannya sudah tercatat.",
  );
});

test("closing the dialog does not turn a paid row back into an open one", async () => {
  apiServer.use(http.get(LIST, () => ok([stored], { total: 1 })));
  const { user } = await openDialog("/invoices?status=all");
  // Somebody else pays it, and the list is read again with the focus.
  stored = paidInvoice();
  fireEvent(document, new Event("visibilitychange", { bubbles: true }));
  await waitFor(() => expect(coveredListButton()).not.toBeInTheDocument());
  apiServer.use(http.get(LIST, () => HttpResponse.error()));

  await user.click(dialog().getByRole("button", { name: "Batal" }));

  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("row", { name: /INV-100112/ })).toHaveTextContent(
    "Lunas",
  );
  expect(screen.queryByRole("button", listButton)).not.toBeInTheDocument();
});

test("as long as nobody knows whether the payment arrived, it cannot be sent", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => HttpResponse.error());
  readInvoice.mockImplementation(() => HttpResponse.error());

  await user.click(submit());

  expect(
    await screen.findByRole("dialog", { name: "INV-100112 belum bisa dibaca" }),
  ).toHaveAccessibleDescription(/^Belum tahu apakah pembayaran ini tercatat/);
  expect(
    dialog().queryByRole("button", { name: /Tandai/ }),
  ).not.toBeInTheDocument();

  readInvoice.mockImplementation(() => ok(stored));
  await user.click(dialog().getByRole("button", { name: /Cek lagi/ }));
  expect(await dialog().findByRole("textbox")).toHaveValue("BCA 2312 0450");
  expect(dateField()).toHaveAccessibleName(/23 Des 2026$/);
  expect(sent).toHaveBeenCalledTimes(1);
  await user.click(dateField());
  expect(screen.getByRole("button", { name: /23 Desember/ })).toHaveFocus();
});

test.each<{ status: number; code: ErrorCode; error: string }>([
  {
    status: 400,
    code: "E-700015",
    error: "Tanggal tidak boleh setelah hari ini.",
  },
  {
    status: 400,
    code: "E-700016",
    error: "Tanggal ini sebelum tagihan terbit, 17 Des 2026.",
  },
  {
    status: 409,
    code: "E-700017",
    error: "Periode dari tanggal ini sudah lewat. Cek lagi tanggalnya.",
  },
])(
  "a date that is refused with $code can be corrected",
  async ({ status, code, error }) => {
    const { user } = await openDialog();
    await fillIn(user);
    answerPayment(() => fail(status, code));

    await user.click(submit());

    await waitFor(() => expect(dateField()).toHaveAccessibleDescription(error));
    expect(dateField()).toHaveFocus();
    await user.type(reference(), "1");
    expect(dateField()).toHaveAccessibleDescription(error);

    answerPayment(() => ok(paidInvoice()));
    await pickDate(user, /22 Desember/);
    expect(dateField()).not.toHaveAccessibleDescription(error);
    await user.click(submit());
    await screen.findByText(/ dari Kopi Senja sudah lunas$/);
    expect(sent).toHaveBeenLastCalledWith({
      ...payment,
      paidOn: "2026-12-22",
      reference: "BCA 2312 04501",
    });
  },
);

test("nothing is sent without a date and a reference", async () => {
  const { user } = await openDialog();

  await user.click(submit());
  await waitFor(() =>
    expect(dateField()).toHaveAccessibleDescription(
      "Pilih tanggal transfernya.",
    ),
  );
  expect(dateField()).toHaveFocus();

  await pickDate(user, /23 Desember/);
  await user.type(reference(), " {Enter}");
  expect(reference()).toHaveAccessibleDescription(
    "Tulis referensi dari rekening koran.",
  );
  // The focus stays in the field, so a screen reader has to be told.
  expect(
    screen.getByRole("img", { name: "Tulis referensi dari rekening koran." }),
  ).toBeInTheDocument();
  expect(sent).not.toHaveBeenCalled();

  await user.click(reference());
  await user.paste("BCA\t2312 0450 \u200b");
  await user.keyboard("{Enter}");
  await screen.findByText(/ dari Kopi Senja sudah lunas$/);
  expect(sent.mock.calls).toEqual([[payment]]);
});

test("an invoice that is gone closes the dialog and leaves the list", async () => {
  readInvoice.mockImplementation(() => fail(404, "E-700012"));
  const app = renderApp("/invoices");
  const button = await screen.findByRole("button", listButton);
  apiServer.use(http.get(LIST, () => HttpResponse.error()));
  await app.user.click(button);

  expect(
    await screen.findByText("Data ini sudah tidak ada"),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  // Also when the list cannot be read again.
  expect(screen.queryByText("INV-100112")).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

test("a role that lost the right meanwhile is told so, and the button goes", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => fail(403, "E-110011"));
  apiServer.use(
    http.get(SESSION, () => ok(session({ permissions: ["invoices.view"] }))),
  );

  await user.click(submit());

  expect(await dialog().findByRole("alert")).toHaveTextContent(
    "Peranmu baru saja berubah. Muat ulang halaman ini.",
  );
  await user.click(dialog().getByRole("button", { name: "Batal" }));
  await waitFor(() =>
    expect(screen.queryByRole("button", listButton)).not.toBeInTheDocument(),
  );
  expect(screen.getByText("INV-100112")).toBeInTheDocument();
});

test("the page closes when the role lost the invoices meanwhile", async () => {
  const { user } = await openDialog();
  await fillIn(user);
  answerPayment(() => fail(403, "E-110011"));
  apiServer.use(http.get(SESSION, () => ok(session({ permissions: [] }))));

  await user.click(submit());

  expect(
    await screen.findByRole("heading", {
      name: "Kamu tidak punya akses ke Tagihan",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("on the page of a shop the refusal stays when the role lost the invoices", async () => {
  apiServer.use(
    http.get(`/api/platform/tenants/${shop().id}`, () => ok(shopDetail())),
  );
  const { user } = await openDialog(`/shops/${shop().id}`);
  await fillIn(user);
  answerPayment(() => fail(403, "E-110011"));
  apiServer.use(http.get(SESSION, () => ok(session({ permissions: [] }))));

  await user.click(submit());

  await waitFor(() => expect(coveredListButton()).not.toBeInTheDocument());
  expect(await dialog().findByRole("alert")).toHaveTextContent(
    "Peranmu baru saja berubah. Muat ulang halaman ini.",
  );
  await user.click(dialog().getByRole("button", { name: "Batal" }));
  await waitFor(() => expect(screen.getByRole("main")).toHaveFocus());
});

test("a shop that stopped selling gets a period from the day of the transfer, but not from before the lapse", async () => {
  stored = invoice({
    // Until 26 December, from the end of the trial at 01:00 on 27 November.
    periodStart: "2026-11-26T18:00:00.000Z",
    periodEnd: "2026-12-26T18:00:00.000Z",
    tenant: {
      ...invoice().tenant,
      subscriptionStatus: {
        state: "read_only",
        sellingAllowed: false,
        stateEndsAt: null,
        changedAt: "2026-12-03T17:30:00.000Z",
        suspendedAt: null,
      },
    },
  });
  const { user } = await openDialog();

  expect(dialog().getByRole("alert")).toHaveTextContent(
    "Toko tidak aktif sejak 4 Des 2026",
  );
  const period = () =>
    dialog().getByText("Periode").nextElementSibling?.textContent;
  await pickDate(user, /23 Desember/);
  expect(period()).toBe("1 bulan mulai tanggal transfer");

  await user.click(dateField());
  await user.click(screen.getByRole("button", { name: "Bulan sebelumnya" }));
  await user.click(screen.getByRole("button", { name: /26 November/ }));
  expect(period()).toMatch(/^27 Nov–26 Des 2026, bulanan$/);
});

test("a payment does not promise that a suspended shop sells again", async () => {
  stored = invoice({
    tenant: {
      ...invoice().tenant,
      subscriptionStatus: {
        state: "read_only",
        sellingAllowed: false,
        stateEndsAt: null,
        changedAt: "2026-12-03T17:30:00.000Z",
        suspendedAt: "2026-12-10T03:00:00.000Z",
      },
    },
  });

  await openDialog();

  expect(dialog().queryByRole("alert")).not.toBeInTheDocument();
});

test("a payment on the page of a shop also brings its new state", async () => {
  const active = shopDetail().subscription;
  let currentPeriodEnd = "2026-12-31T17:00:00.000Z";
  apiServer.use(
    http.get(`/api/platform/tenants/${shop().id}`, () =>
      ok(
        shopDetail({
          subscription: {
            ...active,
            status: { ...active.status, stateEndsAt: currentPeriodEnd },
          },
        }),
      ),
    ),
  );
  const { user } = await openDialog(`/shops/${shop().id}`);
  expect(screen.getByText("Aktif sampai 31 Des 2026")).toBeInTheDocument();
  await fillIn(user);
  currentPeriodEnd = "2027-01-31T17:00:00.000Z";

  await user.click(submit());

  expect(
    await screen.findByText("Aktif sampai 31 Jan 2027"),
  ).toBeInTheDocument();
});
