import type {
  PlatformSession,
  PlatformSignInStep,
} from "../lib/api/generated/model/index.valibot.ts";

export function session(
  changes: Partial<PlatformSession> = {},
): PlatformSession {
  return {
    staffId: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d01",
    name: "Rina",
    email: "rina@example.com",
    role: {
      id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d02",
      name: "Owner",
      isOwner: true,
    },
    permissions: ["invoices.view", "invoices.mark-paid", "audit.view"],
    hasAuthenticator: true,
    passkeyCount: 0,
    hasGoogle: false,
    csrfToken: "a".repeat(64),
    idleExpiresAt: "2026-12-24T03:30:00.000Z",
    expiresAt: "2026-12-24T11:00:00.000Z",
    ...changes,
  };
}

/** What the API answers to a right code from the email. */
export const signInStep: PlatformSignInStep = {
  hasAuthenticator: true,
  hasPasskey: false,
  expiresAt: "2026-12-27T03:10:00.000Z",
};
