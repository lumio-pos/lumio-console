import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { PagePending } from "../../../components/page-pending.tsx";
import { startPlatformSetup } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformPasskeyCreation,
  PlatformSetup,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { isError, isUnclear } from "../../../lib/api/request.ts";
import { canUsePasskeys } from "../passkeys/credential.ts";
import { AuthenticatorStep } from "./authenticator-step.tsx";
import { ChooseStep } from "./choose-step.tsx";
import { DeadLink } from "./dead-link.tsx";
import { StartFailed } from "./start-failed.tsx";

export type SetupEnd =
  | "dead-link"
  | { email: string; recoveryCodes: string[] }
  /** In doubt when the link is used up and no answer said by what. */
  | { email: string; passkey: "passkey-ready" | "passkey-in-doubt" };

type SetupStepsProps = { token: string; onEnd: (end: SetupEnd) => void };

const queryKey = ["setup"];

export function SetupSteps({ token, onEnd }: SetupStepsProps) {
  const queryClient = useQueryClient();
  const [hasPasskeys] = useState(canUsePasskeys);
  const [step, setStep] = useState<"choose" | "authenticator">(
    hasPasskeys ? "choose" : "authenticator",
  );
  // Outlives each page, because a wait goes on while the person chooses
  // another way.
  const [failure, setFailure] = useState<Error | null>(null);
  const isCreationUsed = useRef(false);
  // What the API may have done although no clear answer came: made a secret that
  // nobody saw, or taken the passkey, which uses up the link.
  const inDoubt = useRef<"secret" | "passkey">(undefined);
  const start = useQuery({
    queryKey,
    queryFn: async () => (await startPlatformSetup({ token })).result,
    // Every call makes a new secret, and what the person has scanned is worth
    // nothing then. So nobody but the person repeats it.
    staleTime: "static",
    retry: false,
    // The secret leaves the cache together with this component.
    gcTime: 0,
  });

  if (start.isPending) return <PagePending />;
  if (start.isError) {
    return isError(start.error, "E-700002") ? (
      <DeadLink />
    ) : (
      <StartFailed error={start.error} onRetry={() => void start.refetch()} />
    );
  }

  const account = start.data;

  async function readCreation(
    signal: AbortSignal,
  ): Promise<PlatformPasskeyCreation> {
    if (!isCreationUsed.current) {
      isCreationUsed.current = true;
      return account.passkey;
    }
    return (await startAgain(signal)).passkey;
  }

  async function startAgain(signal: AbortSignal): Promise<PlatformSetup> {
    try {
      const { result } = await startPlatformSetup({ token }, { signal });
      signal.throwIfAborted();
      // The link still works, so no passkey was taken.
      inDoubt.current = undefined;
      // The page of the app has to show the secret that counts now.
      queryClient.setQueryData<PlatformSetup>(queryKey, result);
      return result;
    } catch (error) {
      if (isUnclear(error)) inDoubt.current ??= "secret";
      throw error;
    }
  }

  async function openApp(signal: AbortSignal): Promise<void> {
    if (inDoubt.current) await startAgain(signal);
    open("authenticator");
  }

  function open(next: typeof step) {
    setStep(next);
    setFailure((last) => (isError(last, "E-100007") ? last : null));
  }

  const stepProps = {
    token,
    account,
    failure,
    onFailure: setFailure,
  };
  return step === "choose" ? (
    <ChooseStep
      {...stepProps}
      readCreation={readCreation}
      onAnswerLost={() => {
        inDoubt.current = "passkey";
      }}
      onAccountReady={() =>
        onEnd({ email: account.email, passkey: "passkey-ready" })
      }
      onLinkRefused={() =>
        onEnd(
          inDoubt.current === "passkey"
            ? { email: account.email, passkey: "passkey-in-doubt" }
            : "dead-link",
        )
      }
      onUseApp={openApp}
    />
  ) : (
    <AuthenticatorStep
      {...stepProps}
      onAccountReady={(recoveryCodes) =>
        onEnd({ email: account.email, recoveryCodes })
      }
      onLinkRefused={() => onEnd("dead-link")}
      onBack={hasPasskeys ? () => open("choose") : undefined}
    />
  );
}
