import type { PlatformSetup } from "../lib/api/generated/model/index.valibot.ts";

export const setupToken =
  "3f9a1c5e7b2d40869e1a7c3b5d8f02a46c9e1b7d3a5f80c2e4b6d9a1c3e5f708";

export const account: PlatformSetup = {
  name: "Rina",
  // The + has to be encoded in the address of the QR code.
  email: "rina+konsol@example.com",
  secret: "MGOK2N4KSUI5SV7OIODDF64ZAHZ32B6L",
  passkey: {
    publicKey: {
      rp: { name: "Lumio Console", id: "localhost" },
      user: {
        id: "AZaj8Hs8fS6cGl5PanuNAQ",
        name: "rina+konsol@example.com",
        displayName: "Rina",
      },
      challenge: "9TJbGq7Yw0n3V5cQkUe1mZsR8xLhPfD2aBtK6iWoNyA",
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: "required",
        requireResidentKey: true,
        userVerification: "required",
      },
      attestation: "none",
    },
  },
  expiresAt: "2026-12-25T03:00:00.000Z",
};

export const recoveryCodes = [
  "K3M9X-2QRTB",
  "7W0PD-V5HN8",
  "RB64T-JCS1Y",
  "2ZQFE-9MKA7",
  "HX8VN-03WGD",
  "5TYJC-P6R4B",
  "QN1KS-8EZ2M",
  "DG7HA-XV0F9",
  "4CWPT-B3YQ5",
  "M6RSJ-1NK8H",
];
