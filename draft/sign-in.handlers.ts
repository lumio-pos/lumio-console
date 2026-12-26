import { http, HttpResponse } from "msw";
import type {
  PlatformEmailSignInConfirm,
  PlatformGoogleRequest,
  PlatformGoogleSignInConfirm,
  PlatformPasskey,
  PlatformPasskeyCreate,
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

const { now, staff, sessionOf, readSession } = example;
// The set-up has one link only, for him.
const [maya, bagas] = staff;

const withoutSeparators = (code: string) => code.replace(/[\s-]/g, "");

const readPending = (request: Request) =>
  new RegExp(`${PENDING_COOKIE}=([^;]+)`).exec(
    request.headers.get("cookie") ?? "",
  )?.[1];

type Person = (typeof staff)[number];
type Passkey = PlatformPasskey & { credentialId: unknown; staffId: string };

const daysAgo = (days: number) =>
  new Date(now().getTime() - days * 24 * 60 * MINUTE).toISOString();

let passkeys: Passkey[] = [
  { name: "Chrome di Windows", createdAt: daysAgo(2) },
  { name: "iPhone Maya", createdAt: daysAgo(0) },
].map((passkey) => ({
  ...passkey,
  id: crypto.randomUUID(),
  credentialId: null,
  staffId: maya.id,
}));
/** Whose set-up was finished with a passkey. */
const withoutApp = new Set<string>();

const passkeysOf = (id: string) =>
  passkeys.filter(({ staffId }) => staffId === id);

function addPasskey(
  staffId: string,
  { id, name, credential }: PlatformPasskeyCreate,
): PlatformPasskey {
  const passkey = { id, name, createdAt: now().toISOString() };
  passkeys.push({ ...passkey, credentialId: credential.id, staffId });
  return passkey;
}

/** The one session of the browser. */
let signedInAt = now().getTime();
const isSessionOld = () => now().getTime() - signedInAt > 10 * MINUTE;

/** What each ceremony waits for. An answer uses it up. */
type Ceremony = "sign-in" | "set-up" | "add";
const challenges = new Map<Ceremony, string>();

function newChallenge(ceremony: Ceremony): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const challenge = Buffer.from(bytes).toString("base64url");
  challenges.set(ceremony, challenge);
  return challenge;
}

/** Looks at the challenge only. The API checks the signature too. */
function isAnswerTo(
  ceremony: Ceremony,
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
  { id, email, name }: { id: string; email: string; name: string },
  ceremony: Ceremony,
  request: Request,
): PlatformPasskeyCreation {
  return {
    publicKey: {
      rp: { name: "Lumio Console", id: hostOf(request) },
      user: {
        id: Buffer.from(id).toString("base64url"),
        name: email,
        displayName: name,
      },
      challenge: newChallenge(ceremony),
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      timeout: 5 * MINUTE,
      excludeCredentials:
        ceremony === "add"
          ? passkeysOf(id)
              .filter(({ credentialId }) => credentialId !== null)
              .map(({ credentialId }) => ({
                type: "public-key",
                id: credentialId,
              }))
          : [],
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
    hasPasskey: passkeysOf(person.id).length > 0,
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
  signedInAt = now().getTime();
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

  http.get("*/api/draft/session/old", () => {
    signedInAt = 0;
    return new HttpResponse(null, {
      status: 302,
      headers: { Location: "/passkeys" },
    });
  }),
  http.get("*/api/platform/auth/passkeys", ({ request }) => {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    const own = passkeysOf(session.staffId);
    return ok(own.map(({ id, name, createdAt }) => ({ id, name, createdAt })));
  }),
  http.post("*/api/platform/auth/passkeys/start", ({ request }) => {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    if (isSessionOld()) return fail(403, "E-700029");
    const { staffId: id, name, email } = session;
    if (passkeysOf(id).length >= 10) return fail(409, "E-700031");
    return ok(creationFor({ id, name, email }, "add", request));
  }),
  http.post("*/api/platform/auth/passkeys", async ({ request }) => {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    const passkey = (await request.json()) as PlatformPasskeyCreate;
    if (!isAnswerTo("add", passkey.credential)) return fail(400, "E-700030");
    return ok(addPasskey(session.staffId, passkey));
  }),
  http.delete("*/api/platform/auth/passkeys/:id", ({ request, params }) => {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    if (isSessionOld()) return fail(403, "E-700029");
    const own = passkeysOf(session.staffId);
    if (!own.some(({ id }) => id === params.id)) return fail(404, "E-700028");
    if (own.length === 1 && withoutApp.has(session.staffId)) {
      return fail(409, "E-700027");
    }
    passkeys = passkeys.filter(({ id }) => id !== params.id);
    return ok(null);
  }),

  http.post("*/api/platform/auth/setup/start", ({ request }) => {
    const account: PlatformSetup = {
      name: bagas.name,
      email: bagas.email,
      secret: "MGOK2N4KSUI5SV7OIODDF64ZAHZ32B6L",
      passkey: creationFor(bagas, "set-up", request),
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
      addPasskey(bagas.id, passkey);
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
