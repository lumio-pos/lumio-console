import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { REASON, SHOP_ID } from "../../../draft/support.handlers.ts";
import { apiServer } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { SHOP_PATH, startSupport } from "../../testing/support.ts";

/** The clock on the page ticks once in a real second, later on a busy computer. */
const TICK = 10_000;

const ACCESS = `/api/platform/tenants/${SHOP_ID}/support-access`;

const card = async () =>
  within(await screen.findByRole("region", { name: "Data penjualan" }));

test("asks the shop with a reason, and then waits for its answer", async () => {
  const draft = startSupport();
  const { user } = draft.open(SHOP_PATH);

  await user.click(await screen.findByRole("button", { name: "Minta akses" }));
  await user.click(
    screen.getByRole("textbox", { name: "Alasan untuk pemilik toko" }),
  );
  await user.paste(`  ${REASON.replace(" ", "\t")} `);
  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));

  expect(
    await screen.findByText("Permintaan akses sudah dikirim"),
  ).toBeVisible();
  expect(draft.log[0]?.details).toEqual({ reason: REASON });
  const state = await card();
  expect(state.getByText("Menunggu jawaban toko")).toBeVisible();
  expect(
    state.getByText(
      "Diminta hari ini, 14.40. Pemilik toko melihatnya di back office.",
    ),
  ).toBeVisible();
  expect(state.queryByRole("button", { name: /Minta/ })).toBeNull();
});

test.each([
  ["", "Tulis alasannya."],
  ["   ", "Tulis alasannya."],
  ["a".repeat(201), "Tulis alasan paling panjang 200 karakter."],
])("refuses a reason that the shop cannot use: %j", async (reason, message) => {
  const draft = startSupport();
  const { user } = draft.open(SHOP_PATH);

  await user.click(await screen.findByRole("button", { name: "Minta akses" }));
  const field = screen.getByRole("textbox");
  if (reason) {
    await user.click(field);
    await user.paste(reason);
  }
  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));

  expect(await screen.findByText(message)).toBeVisible();
  expect(field).toHaveFocus();
  expect(draft.log).toEqual([]);
});

test("a second try after a lost answer makes no second request", async () => {
  const draft = startSupport();
  let isLost = true;
  apiServer.use(
    http.post(ACCESS, async ({ request }) => {
      if (!isLost) return undefined;
      isLost = false;
      const { id, reason } = (await request.clone().json()) as {
        id: string;
        reason: string;
      };
      draft.ask({ id, reason });
      return HttpResponse.error();
    }),
  );
  const { user } = draft.open(SHOP_PATH);
  await user.click(await screen.findByRole("button", { name: "Minta akses" }));
  await user.type(screen.getByRole("textbox"), REASON);
  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));
  await screen.findByRole("alert");
  // The card behind the dialog knows it already.
  await screen.findByText("Menunggu jawaban toko");

  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(await screen.findByText("Menunggu jawaban toko")).toBeVisible();
  expect(draft.log).toHaveLength(1);
});

test("a request that another tab sent already is shown instead", async () => {
  const draft = startSupport();
  const { user } = draft.open(SHOP_PATH);
  await user.click(await screen.findByRole("button", { name: "Minta akses" }));
  draft.ask();
  await user.type(screen.getByRole("textbox"), "Alasan lain");
  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));

  expect(
    await screen.findByText(
      "Permintaanmu yang sebelumnya sudah sampai di toko.",
    ),
  ).toBeVisible();
  expect(await screen.findByText("Menunggu jawaban toko")).toBeVisible();
});

test("a refusal says when, and leaves the way open to ask again", async () => {
  const draft = startSupport();
  draft.refuse();
  const { user } = draft.open(SHOP_PATH);

  expect(
    await screen.findByText(
      "Ditolak hari ini, 14.40. Hubungi pemiliknya dulu sebelum meminta lagi.",
    ),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Minta lagi" }));
  expect(screen.getByRole("dialog")).toBeVisible();
});

test(
  "the time left counts down without a request, and the end closes the card",
  { timeout: 3 * TICK },
  async () => {
    const draft = startSupport();
    draft.allow();
    draft.passMinutes(2);
    let reads = 0;
    apiServer.use(
      http.get(ACCESS, () => {
        reads += 1;
      }),
    );
    draft.open(SHOP_PATH);
    expect(await screen.findByText(/^Sisa 23 jam 58 menit\./)).toBeVisible();

    draft.passMinutes(23 * 60);
    expect(
      await screen.findByText(/^Sisa 58 menit\./, {}, { timeout: TICK }),
    ).toBeVisible();
    expect(reads).toBe(1);

    draft.passMinutes(59);
    expect(
      await screen.findByRole(
        "button",
        { name: "Minta akses" },
        { timeout: TICK },
      ),
    ).toBeVisible();
    await waitFor(() => expect(reads).toBe(2));
  },
);

test(
  "a computer whose clock runs ahead asks again until the access is over",
  { timeout: 3 * TICK },
  async () => {
    const draft = startSupport();
    draft.allow();
    const answer = { success: true, message: "OK.", meta: {}, errors: [] };
    const running = {
      id: SHOP_ID,
      reason: REASON,
      state: "running",
      requestedAt: "2026-12-24T07:40:00.000Z",
      answeredAt: "2026-12-24T07:40:00.000Z",
      expiresAt: "2026-12-24T07:41:00.000Z",
      endedByShopAt: null,
    };
    const states = ["running", "running", "ended"];
    apiServer.use(
      http.get(ACCESS, () =>
        HttpResponse.json({
          ...answer,
          result: { ...running, state: states.shift() ?? "ended" },
        }),
      ),
    );
    draft.open(SHOP_PATH);
    await screen.findByText("Akses berjalan");

    draft.passMinutes(2);
    await waitFor(() => expect(states).toHaveLength(1), { timeout: TICK });
    expect(screen.getByText("Akses berjalan")).toBeVisible();
    draft.passMinutes(1);

    expect(
      await screen.findByRole(
        "button",
        { name: "Minta akses" },
        { timeout: TICK },
      ),
    ).toBeVisible();
  },
);

test("the consent for one person is not the consent for another, the Owner included", async () => {
  const draft = startSupport("Maya Kartika");
  // For Intan.
  draft.allow();
  draft.open(SHOP_PATH);

  expect(
    await screen.findByRole("button", { name: "Minta akses" }),
  ).toBeVisible();
  expect(screen.queryByText("Akses berjalan")).toBeNull();
});

test("a read from before the request does not take it away again", async () => {
  const draft = startSupport();
  const { user, queryClient } = draft.open(SHOP_PATH);
  await user.click(await screen.findByRole("button", { name: "Minta akses" }));
  await user.type(screen.getByRole("textbox"), REASON);
  const answer = hold();
  apiServer.use(
    http.get(ACCESS, async () => {
      await answer.released;
      return HttpResponse.json({
        success: true,
        message: "OK.",
        meta: {},
        errors: [],
        result: null,
      });
    }),
  );
  void queryClient.invalidateQueries();

  await user.click(screen.getByRole("button", { name: "Kirim permintaan" }));
  await screen.findByText("Menunggu jawaban toko");
  answer.release();

  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.getByText("Menunggu jawaban toko")).toBeVisible();
});

test(
  "a clock that runs far ahead asks less and less often",
  { timeout: 9 * TICK },
  async () => {
    const draft = startSupport();
    draft.allow();
    let reads = 0;
    const access = {
      id: SHOP_ID,
      reason: REASON,
      state: "running",
      requestedAt: "2026-12-24T07:40:00.000Z",
      answeredAt: "2026-12-24T07:40:00.000Z",
      expiresAt: "2026-12-24T07:41:00.000Z",
      endedByShopAt: null,
    };
    apiServer.use(
      http.get(ACCESS, () => {
        reads += 1;
        return HttpResponse.json({
          success: true,
          message: "OK.",
          meta: {},
          errors: [],
          result: access,
        });
      }),
    );
    draft.open(SHOP_PATH);
    await screen.findByText("Akses berjalan");

    // A minute after the end, and then 1, 2 and 4 minutes later.
    for (const [index, minutes] of [2, 1, 2, 4].entries()) {
      draft.passMinutes(minutes);
      await waitFor(() => expect(reads).toBe(2 + index), { timeout: TICK });
    }
    draft.passMinutes(7);
    // Longer than a tick of the clock on the page.
    await new Promise((resolve) => setTimeout(resolve, 2500));

    expect(reads).toBe(5);
  },
);
