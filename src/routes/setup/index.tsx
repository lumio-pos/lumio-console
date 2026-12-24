import { createFileRoute } from "@tanstack/react-router";
import { openSetupLink } from "../../features/auth/setup/open-setup-link.ts";

export const Route = createFileRoute("/setup/")({
  beforeLoad: ({ context, location }) =>
    openSetupLink(context.queryClient, location),
});
