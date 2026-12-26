import { session } from "../src/testing/session.ts";
import {
  ownerRole,
  ownRecord,
  role,
  staffMember,
  supportRole,
} from "../src/testing/staff.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

const invited = staffMember({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d23",
  name: "Dimas Aryanto",
  email: "dimas@example.com",
  hasAccess: false,
  setupLinkExpiresAt: "2026-12-25T07:15:00.000Z",
});

test.beforeEach(async ({ page, api }) => {
  await page.clock.setFixedTime("2026-12-24T07:15:00Z");
  api.answer("getPlatformSession", ok(session()));
  api.answer("listPlatformRoles", ok([supportRole, role(), ownerRole]));
  api.answer("listPlatformStaff", ok([staffMember(), ownRecord()]));
});

test("an Owner invites somebody, who then waits for the activation", async ({
  page,
  api,
  checkPage,
}) => {
  await page.goto("/staff");
  await page.getByRole("button", { name: "Undang staf" }).click();
  const dialog = page.getByRole("dialog", { name: "Undang staf" });
  await dialog.getByRole("textbox", { name: "Nama" }).fill(invited.name);
  await dialog.getByRole("textbox", { name: "Email" }).fill(invited.email);
  await dialog.getByRole("button", { name: /Peran/ }).click();
  await page.getByRole("option", { name: "Keuangan" }).click();
  await checkPage();

  api.answer("createPlatformStaff", [ok(invited)]);
  api.answer("listPlatformStaff", ok([staffMember(), invited, ownRecord()]));
  await dialog.getByRole("button", { name: "Kirim undangan" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row", { name: /Dimas Aryanto/ })).toContainText(
    "Menunggu aktivasi",
  );
});

test("a new link asks first and works with the keyboard alone", async ({
  page,
  api,
  checkPage,
  tab,
}) => {
  await page.goto("/staff");
  const menu = page.getByRole("button", { name: "Aksi untuk Bagas Prakoso" });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Ubah staf" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  const question = page.getByRole("alertdialog", {
    name: "Kirim link baru ke Bagas Prakoso?",
  });
  await expect(question).toBeFocused();
  await checkPage();
  await page.keyboard.press(tab);
  await expect(question.getByRole("button", { name: "Batal" })).toBeFocused();
  await page.keyboard.press(tab);
  api.answer("createPlatformSetupLink", [
    ok(staffMember({ hasAccess: false })),
  ]);
  await page.keyboard.press("Enter");

  await expect(page.getByText(/^Link baru untuk Bagas Prakoso/)).toBeVisible();
  await expect(menu).toBeFocused();
});

test("a role that another Owner changed during the save is asked again", async ({
  page,
  api,
  checkPage,
}) => {
  await page.goto("/roles");
  await page.getByRole("button", { name: "Aksi untuk Keuangan" }).click();
  await page.getByRole("menuitem", { name: "Ubah peran" }).click();
  const dialog = page.getByRole("dialog", { name: "Ubah peran" });
  await dialog.getByRole("textbox").fill("Keuangan Pusat");
  const log = dialog.getByRole("checkbox", {
    name: "Melihat riwayat aktivitas",
  });
  // The box itself is hidden behind the drawn one.
  await log.press("Space");
  await expect(log).not.toBeChecked();

  // Not with `api.answer`, because the contract v0.2.0 does not have the code.
  await page.route(`**/api/platform/roles/${role().id}`, (route) => {
    const now = role({ permissions: ["invoices.view", "audit.view"] });
    api.answer("listPlatformRoles", ok([supportRole, now, ownerRole]));
    const error = {
      code: "E-700018",
      field: "shownPermissions",
      message: "The request failed.",
    };
    return route.fulfill({
      status: 409,
      json: {
        success: false,
        message: "The request failed.",
        meta: {},
        errors: [error],
        result: null,
      },
    });
  });
  await dialog.getByRole("button", { name: "Simpan perubahan" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Izin peran ini baru saja diubah Owner lain",
  );
  await expect(log).toBeChecked();
  await expect(
    dialog.getByRole("checkbox", { name: "Menandai tagihan lunas" }),
  ).not.toBeChecked();
  await expect(dialog.getByRole("textbox")).toHaveValue("Keuangan Pusat");
  await checkPage();
});

for (const width of [1280, 320]) {
  test(`staff and roles fit in a window ${width} wide`, async ({
    page,
    checkPage,
  }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/staff");
    await expect(page.getByText("bagas@example.com")).toBeVisible();
    await checkPage();

    await page.goto("/roles");
    await expect(page.getByText("Belum dipakai")).toBeVisible();
    await checkPage();
    await page.getByRole("button", { name: "Buat peran" }).click();
    await expect(
      page.getByRole("checkbox", { name: "Melihat tagihan" }),
    ).toBeVisible();
    await checkPage();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Aksi untuk Keuangan" }).click();
    await page.getByRole("menuitem", { name: "Hapus peran" }).click();
    await expect(
      page.getByRole("dialog", { name: "Keuangan masih dipakai 1 staf" }),
    ).toBeVisible();
    await checkPage();
  });
}
