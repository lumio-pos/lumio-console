import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PagePending } from "../../../components/page-pending.tsx";
import { DeadLink, NoLink } from "./dead-link.tsx";
import { forgetSetupToken, readSetupToken } from "./open-setup-link.ts";
import { RecoveryCodes } from "./recovery-codes.tsx";
import { type SetupEnd, SetupSteps } from "./setup-steps.tsx";
import { useHasLeft } from "./use-has-left.ts";

export function SetupPage() {
  const queryClient = useQueryClient();
  // Kept here too, because the set-up outlives its token.
  const [token] = useState(() => readSetupToken(queryClient));
  // Takes everything secret off the page, and out of its state.
  if (useHasLeft()) return <PagePending />;
  return token === undefined ? <NoLink /> : <Setup token={token} />;
}

function Setup({ token }: { token: string }) {
  const queryClient = useQueryClient();
  const [end, setEnd] = useState<SetupEnd | null>(null);

  function finish(outcome: SetupEnd) {
    forgetSetupToken(queryClient);
    setEnd(outcome);
  }

  if (end === null) return <SetupSteps token={token} onEnd={finish} />;
  if (end === "dead-link") return <DeadLink />;
  return <RecoveryCodes email={end.email} codes={end.recoveryCodes} />;
}
