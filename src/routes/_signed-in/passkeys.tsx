import { createFileRoute } from "@tanstack/react-router";
import { PasskeysPage } from "../../features/auth/passkeys/passkeys-page.tsx";

export const Route = createFileRoute("/_signed-in/passkeys")({
  component: PasskeysPage,
});
