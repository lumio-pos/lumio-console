import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import {
  completePlatformPasskeySignIn,
  startPlatformPasskeySignIn,
} from "../../../lib/api/generated/endpoints.ts";
import { askForPasskey } from "../passkeys/credential.ts";
import { usePasskeyDialog } from "../passkeys/use-passkey-dialog.ts";
import { leaveSignIn, startSession } from "../session.ts";

type PasskeySignIn = {
  /** The device has answered, and the answer goes to the API now. */
  onSend: () => void;
  onFailure: (failure: Error) => void;
};

/**
 * A whole sign-in: the passkey says who the person is, also after a first step.
 * Every try starts with a new challenge, because each is worth one answer.
 */
export function usePasskeySignIn({ onSend, onFailure }: PasskeySignIn) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const openDialog = usePasskeyDialog();

  return async function signInWithPasskey(): Promise<void> {
    const signal = openDialog();
    try {
      const { result: request } = await startPlatformPasskeySignIn({ signal });
      const credential = await askForPasskey(request.publicKey, signal);
      onSend();
      const { result } = await completePlatformPasskeySignIn({ credential });
      startSession(queryClient, result);
      await leaveSignIn(router);
    } catch (error) {
      if (!signal.aborted) onFailure(error as Error);
    }
  };
}
