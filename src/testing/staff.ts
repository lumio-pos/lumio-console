import type {
  PlatformRole,
  PlatformStaff,
} from "../lib/api/generated/model/index.valibot.ts";
import { session } from "./session.ts";

const createdAt = "2026-12-02T03:00:00.000Z";

/** The role of the person in `session()`. */
export const ownerRole: PlatformRole = {
  ...session().role,
  permissions: session().permissions,
  createdAt,
};

export function role(changes: Partial<PlatformRole> = {}): PlatformRole {
  return {
    id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d11",
    name: "Keuangan",
    isOwner: false,
    permissions: ["invoices.view", "invoices.mark-paid", "audit.view"],
    createdAt,
    ...changes,
  };
}

/** Sees the shops and nothing else. */
export const supportRole = role({
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d12",
  name: "Dukungan",
  permissions: [],
});

/** Somebody who can sign in. */
export function staffMember(
  changes: Partial<PlatformStaff> = {},
): PlatformStaff {
  return {
    id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8d21",
    name: "Bagas Prakoso",
    email: "bagas@example.com",
    role: role(),
    hasAccess: true,
    hasAuthenticator: true,
    passkeyCount: 0,
    hasGoogle: false,
    setupLinkExpiresAt: null,
    createdAt,
    ...changes,
  };
}

/** The person in `session()`, as a row of the list. */
export function ownRecord(): PlatformStaff {
  const { staffId: id, name, email } = session();
  return staffMember({ id, name, email, role: ownerRole });
}
