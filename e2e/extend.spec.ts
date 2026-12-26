import type { PlatformTenantDetail } from "../src/lib/api/generated/model/index.valibot.ts";
import { invoice } from "../src/testing/invoices.ts";
import { session } from "../src/testing/session.ts";
import { shop, shopDetail } from "../src/testing/shops.ts";
import { fail, ok } from "./answers.ts";
import { expect, test } from "./test.ts";

const { subscription } = shopDetail();

function inGrace(
  stateEndsAt: string,
  changes: Partial<PlatformTenantDetail> = {},
) {
  return shopDetail({
    // A month after the grace began.
    graceEndsBefore: "2027-01-20T03:00:00.000Z",
    subscription: {
      ...subscription,
      status: {
        state: "grace",
        sellingAllowed: true,
        stateEndsAt,
        changedAt: "2026-12-20T03:00:00.000Z",
        suspendedAt: null,
      },
    },
    ...changes,
  });
}

const before = inGrace("2026-12-27T03:00:00.000Z");
const extended = inGrace("2027-01-03T03:00:00.000Z", {
  lastExtension: {
    days: 7,
    at: "2026-12-24T05:00:00.000Z",
    actorName: "Bagas Prakoso",
  },
});
const suspended = shopDetail({
  suspension: {
    at: "2026-12-24T05:00:00.000Z",
    actorName: "Maya Kartika",
    reason: "Tiga laporan penipuan dari pembeli",
  },
});

const finance = session({
  name: "Bagas Prakoso",
  role: { ...session().role, name: "Keuangan", isOwner: false },
  permissions: ["invoices.view", "tenants.extend"],
});
const owner = session({
  permissions: [...session().permissions, "tenants.extend"],
  role: { ...session().role, name: "Owner", isOwner: true },
});

test.beforeEach(async ({ page, api }) => {
  await page.clock.setFixedTime("2026-12-24T05:00:00Z");
  api.answer("getPlatformSession", ok(finance));
  api.answer("getPlatformTenant", ok(before));
  api.answer("listPlatformInvoices", ok([invoice()]));
});

test("extends a shop with the keyboard alone, and then says why not again", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  await page.goto(`/shops/${shop().id}`);
  const open = page.getByRole("button", { name: "Perpanjang masa tenggang" });
  await open.focus();
  await checkPage();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", {
    name: "Perpanjang masa tenggang Kopi Senja?",
  });
  const date = dialog.getByRole("button", { name: /^Berakhir tanggal/ });
  await expect(date).toBeFocused();
  // Three weeks down and three days back is 11 January, a day over the limit.
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Hari ini, Kamis, 24 Desember 2026" }),
  ).toBeFocused();
  for (const key of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowLeft"]) {
    await page.keyboard.press(key);
  }
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(date).toHaveText("11 Jan 2027");
  await expect(date).toBeFocused();
  await page.keyboard.press(tab);
  await page.keyboard.press("Enter");
  await expect(date).toBeFocused();
  await expect(date).toHaveAccessibleDescription(
    "Paling lama 10 Jan 2027. Lebih dari itu lewat Owner.",
  );
  await checkPage();

  // The calendar opens on the picked day.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("grid")).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(date).toHaveText("3 Jan 2027");
  await expect(date).toBeFocused();
  await page.keyboard.press(tab);
  await expect(dialog.getByRole("textbox")).toBeFocused();
  await page.keyboard.type("Transfer tertahan di bank");
  api.answer("extendPlatformTenant", [ok(extended)]);
  api.answer("getPlatformTenant", ok(extended));
  await page.keyboard.press("Enter");

  await expect(
    page.getByText("Masa tenggang Kopi Senja sampai 3 Jan 2027"),
  ).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("main")).toBeFocused();
  await open.focus();
  await expect(page.getByRole("tooltip")).toHaveText(
    "Sudah pernah diperpanjang. Minta Owner kalau perlu lagi.",
  );
  await checkPage();
});

test("suspends a shop with the keyboard alone, and ends it", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  api.answer("getPlatformSession", ok(owner));
  api.answer("getPlatformTenant", ok(shopDetail()));
  await page.goto(`/shops/${shop().id}`);
  const menu = page.getByRole("button", { name: /^Aksi untuk/ });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("menuitem", { name: "Bekukan toko" }),
  ).toBeFocused();
  await checkPage();
  await page.keyboard.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Bekukan Kopi Senja?" });
  const reason = dialog.getByRole("textbox", { name: "Alasan" });
  await expect(reason).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(reason).toHaveAccessibleDescription("Tulis alasannya dulu.");
  await checkPage();
  await page.keyboard.type("Tiga laporan penipuan dari pembeli");
  api.answer("suspendPlatformTenant", [ok(suspended)]);
  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert")).toContainText(
    "Toko dibekukan sejak hari ini, 12.00",
  );
  await expect(dialog).toBeHidden();
  await expect(menu).toBeFocused();
  await checkPage();
  await page.getByRole("button", { name: "Aktifkan lagi" }).focus();
  await page.keyboard.press("Enter");
  await expect(reason.or(page.getByRole("textbox"))).toBeFocused();
  await checkPage();
  await page.keyboard.type("Laporan sudah selesai");
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  // Another Owner was first.
  api.answer("unsuspendPlatformTenant", [fail(409, "E-700024")]);
  await page.keyboard.press("Enter");

  await expect(page.getByText("Pembekuan ini sudah diakhiri")).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
  await checkPage();
});

test("the dialogs, the banner and the filter fit in a narrow window", async ({
  page,
  api,
  checkPage,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(`/shops/${shop().id}`);
  await page.getByRole("button", { name: "Perpanjang masa tenggang" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("textbox")).toBeVisible();
  await checkPage();

  api.answer("getPlatformSession", ok(owner));
  api.answer("getPlatformTenant", ok(suspended));
  await page.reload();
  await page
    .getByRole("alert")
    .getByRole("button", { name: "Aktifkan lagi" })
    .click();
  await expect(dialog.getByRole("textbox")).toBeVisible();
  await checkPage();

  api.answer(
    "listPlatformTenants",
    ok([shop({ subscriptionStatus: suspended.subscription.status })]),
  );
  await page.goto("/shops?state=suspended");
  await expect(page.getByText("Dibekukan 24 Des 2026")).toBeVisible();
  await checkPage();
});
