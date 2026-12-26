import { createFileRoute } from "@tanstack/react-router";
import { readGoogleSwitch } from "../features/auth/sign-in/google.ts";
import { SignInPage } from "../features/auth/sign-in/sign-in-page.tsx";

export const Route = createFileRoute("/sign-in")({
  // In the main bundle, because a session also ends here without a connection.
  codeSplitGroupings: [],
  // By default an answer of an earlier visit shows first, and the page would
  // change under the person when the new one comes.
  loader: { handler: readGoogleSwitch, staleReloadMode: "blocking" },
  component: SignInPage,
});
