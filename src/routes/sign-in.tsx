import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "../features/auth/sign-in/sign-in-page.tsx";

export const Route = createFileRoute("/sign-in")({
  // In the main bundle, because a session also ends here without a connection.
  codeSplitGroupings: [],
  component: SignInPage,
});
