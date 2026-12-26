import { useEffect, useEffectEvent, useRef } from "react";
import { PagePending } from "../../../components/page-pending.tsx";
import { confirmPlatformGoogleSignIn } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformGoogleSignInConfirm,
  PlatformSignInStep,
} from "../../../lib/api/generated/model/index.valibot.ts";

type GoogleStepProps = {
  answer: PlatformGoogleSignInConfirm;
  onConfirmed: (step: PlatformSignInStep) => void;
  onFailure: (failure: Error) => void;
};

/** Stands for the time in which the API checks what Google gave. */
export function GoogleStep({
  answer,
  onConfirmed,
  onFailure,
}: GoogleStepProps) {
  const hasSent = useRef(false);
  const confirm = useEffectEvent(async () => {
    // The code works once, and React may run an effect twice.
    if (hasSent.current) return;
    hasSent.current = true;
    try {
      const { result } = await confirmPlatformGoogleSignIn(answer);
      onConfirmed(result);
    } catch (error) {
      onFailure(error as Error);
    }
  });

  useEffect(() => {
    void confirm();
  }, []);

  return <PagePending />;
}
