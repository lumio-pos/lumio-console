import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PagePending } from "../../../components/page-pending.tsx";
import { leaveSignInNotice, type SignInNotice } from "../sign-in-notice.ts";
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
  const navigate = useNavigate();
  const [end, setEnd] = useState<SetupEnd | null>(null);

  function finish(outcome: SetupEnd) {
    forgetSetupToken(queryClient);
    setEnd(outcome);
    if (outcome !== "dead-link" && "passkey" in outcome) {
      openConsole({ kind: outcome.passkey, email: outcome.email });
    }
  }

  function openConsole(notice: SignInNotice) {
    // For the guard, which leads to the sign-in when the session of the set-up
    // is over by now or was never there.
    leaveSignInNotice(queryClient, notice);
    // Back must not lead to the set-up again.
    void navigate({ to: "/", replace: true });
  }

  if (end === null) return <SetupSteps token={token} onEnd={finish} />;
  if (end === "dead-link") return <DeadLink />;
  if ("passkey" in end) return <PagePending />;
  const { email, recoveryCodes } = end;
  return (
    <RecoveryCodes
      codes={recoveryCodes}
      onStored={() => openConsole({ kind: "account-ready", email })}
    />
  );
}
