import AxeBuilder from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import type * as endpoints from "../src/lib/api/generated/endpoints.ts";
import type { ErrorBody } from "../src/lib/api/generated/model/index.valibot.ts";
import { invoice } from "../src/testing/invoices.ts";
import { session, signInStep } from "../src/testing/session.ts";
import { shop } from "../src/testing/shops.ts";
import { role, staffMember } from "../src/testing/staff.ts";
import { fail, ok } from "./answers.ts";
import type { Answer } from "./answers.ts";

export { expect };

const operations = {
  getPlatformSession: "GET /api/platform/auth/get-session",
  getPlatformSignInMethods: "GET /api/platform/auth/sign-in/methods",
  startPlatformEmailSignIn: "POST /api/platform/auth/sign-in/email/start",
  confirmPlatformEmailSignIn: "POST /api/platform/auth/sign-in/email",
  startPlatformGoogleSignIn: "POST /api/platform/auth/sign-in/google/start",
  confirmPlatformGoogleSignIn: "POST /api/platform/auth/sign-in/google",
  completePlatformSignIn: "POST /api/platform/auth/sign-in/second-step",
  deletePlatformSession: "POST /api/platform/auth/sign-out",
  listPlatformTenants: "GET /api/platform/tenants",
  getPlatformTenant: `GET /api/platform/tenants/${shop().id}`,
  extendPlatformTenant: `POST /api/platform/tenants/${shop().id}/extend`,
  suspendPlatformTenant: `POST /api/platform/tenants/${shop().id}/suspend`,
  unsuspendPlatformTenant: `POST /api/platform/tenants/${shop().id}/unsuspend`,
  listPlatformInvoices: "GET /api/platform/invoices",
  getPlatformInvoice: `GET /api/platform/invoices/${invoice().id}`,
  markPlatformInvoicePaid: `POST /api/platform/invoices/${invoice().id}/mark-paid`,
  startPlatformSetup: "POST /api/platform/auth/setup/start",
  completePlatformSetup: "POST /api/platform/auth/setup",
  listPlatformAuditEntries: "GET /api/platform/audit-entries",
  listPlatformAuditActors: "GET /api/platform/audit-actors",
  listPlatformRoles: "GET /api/platform/roles",
  updatePlatformRole: `PATCH /api/platform/roles/${role().id}`,
  listPlatformStaff: "GET /api/platform/staff",
  createPlatformStaff: "POST /api/platform/staff",
  createPlatformSetupLink: `POST /api/platform/staff/${staffMember().id}/setup-link`,
} as const;

type Operation = keyof typeof operations;
type AnswerOf<O extends Operation> = Answer<
  Awaited<ReturnType<(typeof endpoints)[O]>> | ErrorBody
>;

type Api = {
  /**
   * One answer serves every call. A list serves one call each, and a call after
   * its end fails the test. A later `answer` replaces an earlier one.
   */
  answer<O extends Operation>(
    operationId: O,
    answers: AnswerOf<O> | AnswerOf<O>[],
  ): void;
};

export const test = base.extend<{
  api: Api;
  /** A page that broke logs its error, so `isBroken` leaves out the console. */
  checkPage: (state?: { isBroken: boolean }) => Promise<void>;
  /** The key that moves the focus to the next button, link or field. */
  tab: string;
}>({
  // For every test: the preview answers what gets past this with the start page,
  // and nobody would notice the request.
  api: [
    async ({ context }, use) => {
      const answers = new Map<string, Answer<unknown> | Answer<unknown>[]>([
        // Nobody is signed in until a test says so.
        [operations.getPlatformSession, fail(401, "E-110006")],
        // What most tests only pass through: the start page, and the way to the
        // last page of the sign-in.
        [operations.listPlatformTenants, ok([])],
        [
          operations.getPlatformSignInMethods,
          ok({ google: true, apple: false }),
        ],
        [operations.startPlatformEmailSignIn, ok(null)],
        [operations.confirmPlatformEmailSignIn, ok(signInStep)],
      ]);
      const unanswered: string[] = [];
      let endTest = () => {};
      const testEnd = new Promise<void>((resolve) => {
        endTest = resolve;
      });

      await context.route(
        (url) => url.pathname.startsWith("/api/"),
        async (route) => {
          const request = route.request();
          const { pathname } = new URL(request.url());
          const key = `${request.method()} ${pathname}`;
          const planned = answers.get(key);
          const answer = Array.isArray(planned) ? planned.shift() : planned;
          if (!answer) {
            unanswered.push(key);
            return route.abort();
          }
          await Promise.race([answer.released, testEnd]);
          await route.fulfill({ status: answer.status, json: answer.body });
        },
      );
      await use({
        answer: (operationId, planned) => {
          answers.set(
            operations[operationId],
            Array.isArray(planned) ? [...planned] : planned,
          );
        },
      });
      // An answer that comes after the page has closed is an error in Playwright.
      endTest();
      await context.unrouteAll({ behavior: "wait" });
      expect(unanswered, "API requests that no test answered").toEqual([]);
    },
    { auto: true },
  ],

  checkPage: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const { url } = message.location();
      // The browser logs every failed request. The test chose the answers of
      // the API, so those say nothing about the page.
      const isAnswer =
        message.text().startsWith("Failed to load resource") &&
        url.includes("/api/");
      // Firefox logs each font that was still loading when the test left a page.
      const isCutOffFont = /downloadable font: .*status=2152398850/s.test(
        message.text(),
      );
      if (!isAnswer && !isCutOffFont) problems.push(`${message.text()} ${url}`);
    });
    page.on("pageerror", (error) => problems.push(error.message));

    await use(async ({ isBroken } = { isBroken: false }) => {
      await page.evaluate(() => document.fonts.ready);
      const { violations } = await new AxeBuilder({ page })
        // React Aria keeps a spoken message here for 7 seconds. It points at a
        // button, which may be gone by then.
        .exclude("[data-live-announcer]")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations).toEqual([]);
      expect(
        await page.evaluate(() => {
          const { scrollWidth, clientWidth } = document.documentElement;
          return scrollWidth - clientWidth;
        }),
        "pixels to scroll sideways",
      ).toBe(0);
      if (!isBroken) expect(problems, "console errors").toEqual([]);
    });
  },

  // Safari on a Mac skips buttons and links on Tab, unless Option is held.
  tab: async ({ browserName }, use) => {
    const isSafari = browserName === "webkit" && process.platform === "darwin";
    await use(isSafari ? "Alt+Tab" : "Tab");
  },
});

export const emailCode = "7K2-M9QX-B4T";

export const button = (page: Page, name: string) =>
  page.getByRole("button", { name });
export const emailField = (page: Page) =>
  page.getByRole("textbox", { name: "Email" });
export const appCodeField = (page: Page) =>
  page.getByRole("textbox", { name: /^Kode 6 angka/ });

export const emailCodeField = (page: Page) =>
  page.getByRole("textbox", { name: "Kode dari email" });

/** From the first page of the sign-in to the one that asks for the email code. */
export async function openEmailCodePage(page: Page) {
  await emailField(page).fill(session().email);
  await page.keyboard.press("Enter");
  await expect(emailCodeField(page)).toBeFocused();
}

/** From the first page of the sign-in to the one that asks for the app code. */
export async function openCodePage(page: Page) {
  await openEmailCodePage(page);
  await page.keyboard.type(emailCode);
  await page.keyboard.press("Enter");
  await expect(appCodeField(page)).toBeFocused();
}

/** All that a page can leave behind in the browser, as one text to search. */
export function keptInBrowser(page: Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify([
      location.href,
      history.state,
      document.title,
      document.cookie,
      { ...localStorage },
      { ...sessionStorage },
    ]),
  );
}
