import { http, HttpResponse } from "msw";
import type {
  PlatformEmailSignInConfirm,
  PlatformGoogleRequest,
  PlatformGoogleSignInConfirm,
  PlatformPasskeyCreation,
  PlatformPasskeyRequest,
  PlatformPasskeySignIn,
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

type Person = (typeof staff)[number];
type Passkey = { credentialId: unknown; staffId: string };

let passkeys: Passkey[] = [];
/** Whose set-up was finished with a passkey. */
const withoutApp = new Set<string>();

const hasPasskey = ({ id }: Person) =>
  passkeys.some(({ staffId }) => staffId === id);

/** What each ceremony waits for. An answer uses it up. */
const challenges = new Map<"sign-in" | "set-up", string>();

function newChallenge(ceremony: "sign-in" | "set-up"): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const challenge = Buffer.from(bytes).toString("base64url");
  challenges.set(ceremony, challenge);
  return challenge;
}

/** Looks at the challenge only. The API checks the signature too. */
function isAnswerTo(
  ceremony: "sign-in" | "set-up",
  { response }: PlatformPasskeySignIn["credential"],
): boolean {
  const { clientDataJSON } = response as { clientDataJSON: string };
  const { challenge } = JSON.parse(
    Buffer.from(clientDataJSON, "base64url").toString(),
  ) as { challenge: string };
  const expected = challenges.get(ceremony);
  challenges.delete(ceremony);
  return challenge === expected;
}

function creationFor(
  person: Person,
  request: Request,
): PlatformPasskeyCreation {
  return {
    publicKey: {
      rp: { name: "Lumio Console", id: hostOf(request) },
      user: {
        id: Buffer.from(person.id).toString("base64url"),
        name: person.email,
        displayName: person.name,
      },
      challenge: newChallenge("set-up"),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      timeout: 5 * MINUTE,
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: "required",
        requireResidentKey: true,
        userVerification: "required",
      },
      attestation: "none",
    },
  };
}

const hostOf = (request: Request) =>
  new URL(`http://${request.headers.get("host")}`).hostname;

/** The first step is done, and the second one waits for this person. */
function wait(person: Person) {
  const step: PlatformSignInStep = {
    hasAuthenticator: !withoutApp.has(person.id),
    hasPasskey: hasPasskey(person),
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
function start(person: Person, result: unknown) {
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
  http.post("*/api/platform/auth/sign-in/passkey/start", ({ request }) => {
    const result: PlatformPasskeyRequest = {
      publicKey: {
        challenge: newChallenge("sign-in"),
        timeout: 5 * MINUTE,
        rpId: hostOf(request),
        allowCredentials: [],
        userVerification: "required",
      },
    };
    return ok(result);
  }),
  http.post("*/api/platform/auth/sign-in/passkey", async ({ request }) => {
    const { credential } = (await request.json()) as PlatformPasskeySignIn;
    if (!isAnswerTo("sign-in", credential)) return fail(401, "E-700001");
    const passkey = passkeys.find(
      ({ credentialId }) => credentialId === credential.id,
    );
    const person = staff.find(({ id }) => id === passkey?.staffId);
    return person ? start(person, sessionOf(person)) : fail(401, "E-700001");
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

  http.post("*/api/platform/auth/setup/start", ({ request }) => {
    const account: PlatformSetup = {
      name: bagas.name,
      email: bagas.email,
      secret: "MGOK2N4KSUI5SV7OIODDF64ZAHZ32B6L",
      passkey: creationFor(bagas, request),
      expiresAt: new Date(now().getTime() + 24 * 60 * MINUTE).toISOString(),
    };
    return ok(account);
  }),
  http.post("*/api/platform/auth/setup", async ({ request }) => {
    const { code, passkey } = (await request.json()) as PlatformSetupComplete;
    if (code && WRONG_CODES.includes(code)) {
      return fail(400, "E-700003", "code");
    }
    if (passkey && !isAnswerTo("set-up", passkey.credential)) {
      return fail(400, "E-700030", "passkey");
    }
    // The link has ended every way in from before.
    passkeys = passkeys.filter(({ staffId }) => staffId !== bagas.id);
    if (passkey) {
      withoutApp.add(bagas.id);
      passkeys.push({
        credentialId: passkey.credential.id,
        staffId: bagas.id,
      });
      return start(bagas, { recoveryCodes: [] });
    }
    withoutApp.delete(bagas.id);
    return start(bagas, {
      recoveryCodes: Array.from(
        { length: 10 },
        (_, index) => `K3M9X-2QRT${index}`,
      ),
    });
  }),
];
