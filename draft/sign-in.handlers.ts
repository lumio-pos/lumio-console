import { http, HttpResponse } from "msw";
import type {
  PlatformEmailSignInConfirm,
  PlatformGoogleRequest,
  PlatformGoogleSignInConfirm,
  PlatformSetup,
  PlatformSetupComplete,
  PlatformSignInComplete,
  PlatformSignInMethods,
  PlatformSignInStep,
} from "../src/lib/api/generated/model/index.valibot.ts";
import { COOKIE, example, fail, ok } from "./extend.handlers.ts";

/** `sign-in.md` has these too. No page and no log shows them. */
const EMAIL_CODE = "7K2M9QXB4T";
const WRONG_CODES = ["000000", "0000000000"];
const LATE_CODE = "111111";

const PENDING_COOKIE = "draft-sign-in";
const MINUTE = 60_000;

const { now, staff, sessionOf } = example;
// The set-up has one link only, for him.
const [, bagas] = staff;

const withoutSeparators = (code: string) => code.replace(/[\s-]/g, "");

const readPending = (request: Request) =>
  new RegExp(`${PENDING_COOKIE}=([^;]+)`).exec(
    request.headers.get("cookie") ?? "",
  )?.[1];

/** The first step is done, and the second one waits for this person. */
function wait(person: (typeof staff)[number]) {
  const step: PlatformSignInStep = {
    hasAuthenticator: true,
    hasPasskey: false,
    expiresAt: new Date(now().getTime() + 10 * MINUTE).toISOString(),
  };
  return ok(step, {
    headers: {
      "Set-Cookie": `${PENDING_COOKIE}=${person.id}; Path=/; Max-Age=600`,
    },
  });
}

/** What the page in place of Google offers, by the `code` that it gives. */
const GOOGLE_ACCOUNTS = {
  bagas: "bagas@example.com",
  maya: "maya@example.com",
  stranger: "An account that nobody in the console has",
  down: "Google does not answer the API",
  off: "Google was turned off in between",
};

/** Until the server stops. `sign-in.md` has the addresses that change it. */
let isGoogleOn = true;

function googlePage(state: string) {
  const links = Object.entries(GOOGLE_ACCOUNTS).map(
    ([code, label]) =>
      `<li><a href="/sign-in/google?code=${code}&state=${state}">${label}</a></li>`,
  );
  return HttpResponse.html(
    `<!doctype html><title>Example of Google</title><h1>Example of Google</h1><ul>${links.join("")}<li><a href="/sign-in/google?error=access_denied&state=${state}">Cancel</a></li></ul>`,
  );
}

/** The end of the sign-in for the API: it starts a session. */
function start(person: (typeof staff)[number], result: unknown) {
  return ok(result, {
    headers: [
      ["Set-Cookie", `${COOKIE}=${person.id}; Path=/`],
      ["Set-Cookie", `${PENDING_COOKIE}=; Path=/; Max-Age=0`],
    ],
  });
}

export const handlers = [
  http.post("*/api/platform/auth/sign-in/email/start", () => ok(null)),
  http.post("*/api/platform/auth/sign-in/email", async ({ request }) => {
    const { email, code } =
      (await request.json()) as PlatformEmailSignInConfirm;
    const person = staff.find((one) => one.email === email.toLowerCase());
    if (!person || withoutSeparators(code).toUpperCase() !== EMAIL_CODE) {
      return fail(401, "E-700001");
    }
    return wait(person);
  }),
  http.get("*/api/platform/auth/sign-in/methods", () => {
    const methods: PlatformSignInMethods = { google: isGoogleOn, apple: false };
    return ok(methods);
  }),
  http.get("*/api/draft/google/:position", ({ params }) => {
    isGoogleOn = params.position === "on";
    return new HttpResponse(null, {
      status: 302,
      headers: { Location: "/sign-in" },
    });
  }),
  http.post("*/api/platform/auth/sign-in/google/start", ({ request }) => {
    if (!isGoogleOn) return fail(404, "E-700036");
    const state = crypto.randomUUID();
    const result: PlatformGoogleRequest = {
      authorizationUrl: `http://${request.headers.get("host")}/api/draft/google`,
    };
    return ok(result, {
      headers: {
        "Set-Cookie": `${PENDING_COOKIE}=${state}; Path=/; Max-Age=600`,
      },
    });
  }),
  http.get("*/api/draft/google", ({ request }) =>
    googlePage(readPending(request) ?? ""),
  ),
  http.post("*/api/platform/auth/sign-in/google", async ({ request }) => {
    const { code, state } =
      (await request.json()) as PlatformGoogleSignInConfirm;
    if (!isGoogleOn || code === "off") return fail(404, "E-700036");
    if (state !== readPending(request)) return fail(401, "E-700026");
    if (code === "down") return fail(503, "E-700032");
    const person = staff.find((one) => one.email === `${code}@example.com`);
    return person ? wait(person) : fail(401, "E-700001");
  }),
  http.post("*/api/platform/auth/sign-in/second-step", async ({ request }) => {
    const pending = readPending(request);
    const person = staff.find((one) => one.id === pending);
    const { code } = (await request.json()) as PlatformSignInComplete;
    if (!person || code === LATE_CODE) return fail(401, "E-700026");
    if (WRONG_CODES.includes(withoutSeparators(code))) {
      return fail(401, "E-700001");
    }
    return start(person, sessionOf(person));
  }),

  http.post("*/api/platform/auth/setup/start", () => {
    const account: PlatformSetup = {
      name: bagas.name,
      email: bagas.email,
      secret: "MGOK2N4KSUI5SV7OIODDF64ZAHZ32B6L",
      expiresAt: new Date(now().getTime() + 24 * 60 * MINUTE).toISOString(),
    };
    return ok(account);
  }),
  http.post("*/api/platform/auth/setup", async ({ request }) => {
    const { code } = (await request.json()) as PlatformSetupComplete;
    if (WRONG_CODES.includes(code)) return fail(400, "E-700003", "code");
    return start(bagas, {
      recoveryCodes: Array.from(
        { length: 10 },
        (_, index) => `K3M9X-2QRT${index}`,
      ),
    });
  }),
];
