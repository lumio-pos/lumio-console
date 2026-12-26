import { defineMessage } from "react-intl";

/** What the API allows one person. */
export const MOST_PASSKEYS = 10;

export const fullMessage = defineMessage({
  id: "passkeys.full",
  defaultMessage: "Kamu sudah punya 10 passkey. Hapus satu dulu.",
});
