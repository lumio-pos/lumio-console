import { createFileRoute } from "@tanstack/react-router";
import { openGoogleReturn } from "../features/auth/sign-in/google.ts";

export const Route = createFileRoute("/sign-in_/google")({
  beforeLoad: ({ context }) => openGoogleReturn(context.queryClient),
});
