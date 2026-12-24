import { session } from "../src/testing/session.ts";
import { ok } from "./answers.ts";
import { expect, test } from "./test.ts";

const startPage = { name: "Belum ada toko" };

test.beforeEach(({ api }) => {
  api.answer("getPlatformSession", ok(session()));
});

test("opens the start page without errors", async ({
  page,
  baseURL,
  checkPage,
}) => {
  const problems: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== baseURL)
      problems.push(`other origin: ${request.url()}`);
  });
  page.on("requestfailed", (request) =>
    problems.push(`failed: ${request.url()}`),
  );
  page.on("response", (response) => {
    if (!response.ok())
      problems.push(`status ${response.status()}: ${response.url()}`);
  });

  await page.goto("/");
  await expect(page.getByRole("heading", startPage)).toBeVisible();
  await expect(page).toHaveTitle("Toko · Lumio Console");

  await checkPage();
  expect(problems).toEqual([]);
});

test("a page that the server does not send shows the error page, whose button loads it", async ({
  page,
  checkPage,
}) => {
  await page.goto("/tidak-ada");
  const link = page.getByRole("link", { name: "Ke halaman utama" });
  await expect(link).toBeVisible();
  await checkPage();
  await page.route("**/*", (route) => route.abort());

  await link.click();

  await expect(
    page.getByRole("heading", { name: "Ada yang tidak beres" }),
  ).toBeVisible();
  await checkPage({ isBroken: true });
  await page.unrouteAll();
  await page.getByRole("button", { name: "Muat ulang halaman" }).click();

  await expect(page.getByRole("heading", startPage)).toBeVisible();
});

test("a page that did not load offline opens at the next click once online", async ({
  page,
  context,
}) => {
  await page.goto("/tidak-ada");
  await expect(
    page.getByRole("link", { name: "Ke halaman utama" }),
  ).toBeVisible();
  await context.setOffline(true);
  const menuEntry = page.getByRole("link", { name: "Toko" });
  await menuEntry.click();
  await expect(
    page.getByRole("heading", { name: "Ada yang tidak beres" }),
  ).toBeVisible();

  await context.setOffline(false);
  await menuEntry.click();

  await expect(page.getByRole("heading", startPage)).toBeVisible();
});
