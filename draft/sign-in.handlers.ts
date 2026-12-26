import { http } from "msw";
import type {
  PlatformEmailSignInConfirm,
  PlatformSetup,
  PlatformSetupComplete,
  PlatformSignInComplete,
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

/** The end of the first step for the API: it starts a session. */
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
  }),
  http.post("*/api/platform/auth/sign-in/second-step", async ({ request }) => {
    const pending = new RegExp(`${PENDING_COOKIE}=([^;]+)`).exec(
      request.headers.get("cookie") ?? "",
    )?.[1];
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
