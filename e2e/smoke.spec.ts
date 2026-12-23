import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations).toEqual([]);
}

test("opens the start page without errors", async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`exception: ${error.message}`));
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
  await expect(
    page.getByRole("heading", { name: "Lumio Console" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  await checkAccessibility(page);
  expect(problems).toEqual([]);
});

test("a page that the server does not send shows the error page, whose button loads it", async ({
  page,
}) => {
  await page.goto("/tidak-ada");
  const link = page.getByRole("link", { name: "Ke halaman utama" });
  await expect(link).toBeVisible();
  await checkAccessibility(page);
  await page.route("**/*", (route) => route.abort());

  await link.click();

  await expect(
    page.getByRole("heading", { name: "Ada yang tidak beres" }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.unrouteAll();
  await page.getByRole("button", { name: "Muat ulang halaman" }).click();

  await expect(
    page.getByRole("heading", { name: "Lumio Console" }),
  ).toBeVisible();
});

test("a page that did not load offline opens at the next click once online", async ({
  page,
  context,
}) => {
  await page.goto("/tidak-ada");
  const link = page.getByRole("link", { name: "Ke halaman utama" });
  await expect(link).toBeVisible();
  await context.setOffline(true);
  await link.click();
  await expect(
    page.getByRole("heading", { name: "Ada yang tidak beres" }),
  ).toBeVisible();

  await context.setOffline(false);
  await page.goBack();
  await link.click();

  await expect(
    page.getByRole("heading", { name: "Lumio Console" }),
  ).toBeVisible();
});
