import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { apiServer, fail, ok } from "../../testing/api-server.ts";
import { hold } from "../../testing/hold.ts";
import { session } from "../../testing/session.ts";
import {
  createPlatformSession,
  deletePlatformSession,
  getPlatformSession,
  listPlatformTenants,
} from "./generated/endpoints.ts";
import {
  ApiTimeoutError,
  forgetCsrfToken,
  setSessionEndedHandler,
} from "./request.ts";

const SIGN_IN = "/api/platform/auth/sign-in";
const SESSION = "/api/platform/auth/get-session";
const SIGN_OUT = "/api/platform/auth/sign-out";

const tokenA = "a".repeat(64);
const tokenB = "b".repeat(64);

const sessionEnded = vi.fn();

beforeEach(() => {
  setSessionEndedHandler(sessionEnded);
});
afterEach(() => {
  forgetCsrfToken();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function signIn(csrfToken: string) {
  apiServer.use(
    http.post(SIGN_IN, () => ok(session({ csrfToken })), { once: true }),
  );
  await createPlatformSession({
    email: "rina@example.com",
    password: "teh-manis-sore",
    code: "482913",
  });
}

/** Answers the next read of the session only when the test calls the result. */
function holdSession(answer: () => Response) {
  const { released, release } = hold();
  apiServer.use(
    http.get(
      SESSION,
      async () => {
        await released;
        return answer();
      },
      { once: true },
    ),
  );
  return release;
}

/** Answers sign-out and resolves to the CSRF header the request carried. */
async function sentCsrfToken() {
  let header: string | null = null;
  apiServer.use(
    http.post(
      SIGN_OUT,
      ({ request }) => {
        header = request.headers.get("x-csrf-token");
        return ok(null);
      },
      { once: true },
    ),
  );
  await deletePlatformSession();
  return header;
}

test("a write carries the CSRF token of the current session", async () => {
  apiServer.use(http.get(SESSION, () => ok(session({ csrfToken: tokenB }))));

  await signIn(tokenA);
  expect(await sentCsrfToken()).toBe(tokenA);
  await getPlatformSession();
  expect(await sentCsrfToken()).toBe(tokenB);
  forgetCsrfToken();
  expect(await sentCsrfToken()).toBeNull();
});

test("two parallel answers end the session once", async () => {
  await signIn(tokenA);
  apiServer.use(http.get(SESSION, () => fail(401, "E-110006")));

  await Promise.allSettled([getPlatformSession(), getPlatformSession()]);

  expect(sessionEnded).toHaveBeenCalledExactlyOnceWith("refused");
  expect(await sentCsrfToken()).toBeNull();
});

test("a late answer of an old session does not end the new one", async () => {
  await signIn(tokenA);
  const answer = holdSession(() => fail(401, "E-110006"));
  const late = getPlatformSession();
  await signIn(tokenB);

  answer();
  await expect(late).rejects.toThrow();

  expect(sessionEnded).not.toHaveBeenCalled();
  expect(await sentCsrfToken()).toBe(tokenB);
});

test("a late session answer does not replace the token of a newer sign-in", async () => {
  await signIn(tokenA);
  const answer = holdSession(() => ok(session({ csrfToken: tokenA })));
  const late = getPlatformSession();
  await signIn(tokenB);

  answer();
  await late;

  expect(await sentCsrfToken()).toBe(tokenB);
});

test.each([503, 200])(
  "a page that is not from the API is a failure with status %i too",
  async (status) => {
    apiServer.use(
      http.get(SESSION, () => HttpResponse.html("<h1>Proxy</h1>", { status })),
    );

    await expect(getPlatformSession()).rejects.toMatchObject({
      name: "ApiError",
      status,
      errors: [],
    });
  },
);

test("30 seconds without an answer count as no connection", async () => {
  vi.useFakeTimers();
  apiServer.use(http.get(SESSION, () => delay("infinite")));
  const failure =
    expect(getPlatformSession()).rejects.toBeInstanceOf(ApiTimeoutError);

  await vi.advanceTimersByTimeAsync(30_000);

  await failure;
});

const MINUTE = 60_000;

/** Signs in at a time that stands still. */
async function signInAt(time: string) {
  vi.useFakeTimers({ now: new Date(time) });
  await signIn(tokenA);
  sessionEnded.mockClear();
}

async function expectEndIn30Minutes() {
  await vi.advanceTimersByTimeAsync(30 * MINUTE - 1);
  expect(sessionEnded).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(sessionEnded).toHaveBeenCalledExactlyOnceWith("idle");
}

test("30 minutes after the last answer the session ends, once", async () => {
  await signInAt("2026-12-26T03:00:00Z");
  await vi.advanceTimersByTimeAsync(20 * MINUTE);
  const answer = holdSession(() => ok(session({ csrfToken: tokenA })));
  const read = getPlatformSession();
  await vi.advanceTimersByTimeAsync(10_000);
  answer();
  await read;

  await expectEndIn30Minutes();
  await vi.advanceTimersByTimeAsync(60 * MINUTE);
  expect(sessionEnded).toHaveBeenCalledOnce();
});

test("an answer without a session in it starts the 30 minutes again too", async () => {
  await signInAt("2026-12-26T03:00:00Z");
  const { released, release } = hold();
  apiServer.use(
    http.get("/api/platform/tenants", async () => {
      await released;
      return ok([], { total: 0 });
    }),
  );
  const read = listPlatformTenants();
  await vi.advanceTimersByTimeAsync(10_000);
  release();
  await read;

  await expectEndIn30Minutes();
});

test("a request without an answer starts the 30 minutes again too", async () => {
  await signInAt("2026-12-26T03:00:00Z");
  await vi.advanceTimersByTimeAsync(20 * MINUTE);
  apiServer.use(http.get(SESSION, () => HttpResponse.error()));
  await expect(getPlatformSession()).rejects.toThrow();

  await expectEndIn30Minutes();
});

test("a tab counts for itself when the browser refuses the storage", async () => {
  const refuse = () => {
    throw new DOMException("Refused", "SecurityError");
  };
  vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse });
  await signInAt("2026-12-26T03:00:00Z");

  await expectEndIn30Minutes();
});

test.each(["visibilitychange", "online"])(
  "after a sleep %s ends the session at once",
  async (event) => {
    await signInAt("2026-12-26T03:00:00Z");
    window.dispatchEvent(new Event(event));
    expect(sessionEnded).not.toHaveBeenCalled();
    // Moves the clock and leaves the timers behind, as a sleep does.
    vi.setSystemTime("2026-12-26T09:00:00Z");

    window.dispatchEvent(new Event(event));

    expect(sessionEnded).toHaveBeenCalledExactlyOnceWith("idle");
  },
);

test("a click after a sleep is not sent and ends the session", async () => {
  await signInAt("2026-12-26T03:00:00Z");
  const sent = vi.fn(() => ok(session()));
  apiServer.use(http.get(SESSION, sent));
  const kept = { ...localStorage };
  vi.setSystemTime("2026-12-26T09:00:00Z");

  await expect(getPlatformSession()).rejects.toMatchObject({ status: 401 });

  expect(sent).not.toHaveBeenCalled();
  expect(sessionEnded).toHaveBeenCalledExactlyOnceWith("idle");
  expect({ ...localStorage }).toEqual(kept);
});

test("a request without a session keeps no other tab open", async () => {
  apiServer.use(http.get(SESSION, () => fail(401, "E-110006")));

  await expect(getPlatformSession()).rejects.toThrow();

  expect({ ...localStorage }).toEqual({});
});

test("an answer after a sleep ends the session and keeps no other tab open", async () => {
  await signInAt("2026-12-26T03:00:00Z");
  const answer = holdSession(() => ok(session({ csrfToken: tokenA })));
  const read = getPlatformSession();
  const kept = { ...localStorage };
  vi.setSystemTime("2026-12-26T09:00:00Z");

  answer();
  await read;

  expect(sessionEnded).toHaveBeenCalledExactlyOnceWith("idle");
  expect({ ...localStorage }).toEqual(kept);
  expect(await sentCsrfToken()).toBeNull();
});
