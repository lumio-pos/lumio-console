import type { PlatformPasskey } from "../lib/api/generated/model/index.valibot.ts";

export const laptopPasskey: PlatformPasskey = {
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8e11",
  name: "Chrome di Windows",
  createdAt: "2026-12-24T03:00:00.000Z",
};
export const phonePasskey: PlatformPasskey = {
  ...laptopPasskey,
  id: "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b8e12",
  name: "iPhone Rina",
};
