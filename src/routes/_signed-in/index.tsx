import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in/")({
  beforeLoad: () => redirect({ to: "/shops", throw: true }),
});
