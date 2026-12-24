import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PagePending } from "../../../components/page-pending.tsx";
import { startPlatformSetup } from "../../../lib/api/generated/endpoints.ts";
import { isError } from "../../../lib/api/request.ts";
import { AuthenticatorStep } from "./authenticator-step.tsx";
import { DeadLink } from "./dead-link.tsx";
import { PasswordStep } from "./password-step.tsx";
import { StartFailed } from "./start-failed.tsx";

export type SetupEnd = "dead-link" | { email: string; recoveryCodes: string[] };

type SetupStepsProps = { token: string; onEnd: (end: SetupEnd) => void };

export function SetupSteps({ token, onEnd }: SetupStepsProps) {
  const [step, setStep] = useState<"password" | "authenticator">("password");
  const [password, setPassword] = useState("");
  // Outlives the page with the code, because a wait goes on while the person
  // changes the password.
  const [failure, setFailure] = useState<Error | null>(null);
  const start = useQuery({
    queryKey: ["setup"],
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
  if (step === "password") {
    const isPasswordRefused = isError(failure, "E-110002");
    return (
      <PasswordStep
        email={account.email}
        password={password}
        isRefused={isPasswordRefused}
        onNext={(newPassword) => {
          setPassword(newPassword);
          if (isPasswordRefused) setFailure(null);
          setStep("authenticator");
        }}
      />
    );
  }
  return (
    <AuthenticatorStep
      account={account}
      credentials={{ token, password }}
      failure={failure}
      onFailure={setFailure}
      onAccountReady={(recoveryCodes) =>
        onEnd({ email: account.email, recoveryCodes })
      }
      onLinkRefused={() => onEnd("dead-link")}
      onBack={() => {
        setPassword("");
        setStep("password");
      }}
    />
  );
}
