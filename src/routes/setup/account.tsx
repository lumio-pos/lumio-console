import { createFileRoute } from "@tanstack/react-router";
import { SetupPage } from "../../features/auth/setup/setup-page.tsx";

export const Route = createFileRoute("/setup/account")({
  component: SetupPage,
});
