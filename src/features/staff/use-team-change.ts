import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { useBlocker } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { defineMessages, type MessageDescriptor, useIntl } from "react-intl";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  getGetPlatformSessionQueryKey,
  getListPlatformRolesQueryKey,
  getListPlatformStaffQueryKey,
} from "../../lib/api/generated/endpoints.ts";
import { ApiError } from "../../lib/api/request.ts";

const messages = defineMessages({
  gone: { id: "staff.change.gone", defaultMessage: "Data ini sudah tidak ada" },
  savedBefore: {
    id: "staff.change.savedBefore",
    defaultMessage:
      "Yang kamu kirim sebelumnya ternyata sudah tersimpan. Cek lagi datanya.",
  },
});

/** Outlives a dialog. A record that was read with other values is a new one. */
const lostTriesOf = new WeakMap<object, unknown[]>();

type TeamChange<Variables, Result> = {
  /**
   * The person or the role as it was read. Without a change of it the next
   * dialog still knows the lost tries of the last one.
   */
  record?: object;
  /** Reads before it is sent. What it gives back ends the try unsent. */
  check?: (variables: Variables) => Promise<Result | undefined>;
  send: (variables: Variables) => Promise<Result>;
  /**
   * Looks into a failure of `send`. What it gives back or throws ends the try
   * in place of that failure.
   */
  onFailure?: (failure: unknown) => Promise<Result | undefined>;
  onDone: (result: Result, variables: Variables) => void;
  /** Also when there is nothing left to change. */
  onClose: () => void;
  /** The person tried to leave the page while this was being sent. */
  onStay?: (variables: Variables) => void;
};

/**
 * A change of a person or a role. It sends once for each call of `change`, and
 * after every answer, also after one that did not come, the lists are read
 * again.
 */
export function useTeamChange<Variables, Result>({
  record,
  check,
  send,
  onFailure,
  onDone,
  onClose,
  onStay,
}: TeamChange<Variables, Result>) {
  const intl = useIntl();
  const showToast = useToast();
  const queryClient = useQueryClient();
  // Beside the state, which a second press in the same moment does not see yet.
  const isSent = useRef(false);
  const [lostTries, setLostTries] = useState(
    () => ((record && lostTriesOf.get(record)) ?? []) as Variables[],
  );
  const { mutateAsync, isPending, variables, error, reset } = useMutation({
    mutationFn: async (sent: Variables) => {
      const found = await check?.(sent);
      if (found !== undefined) return found;
      try {
        return await send(sent);
      } catch (thrown) {
        if (isUnclear(thrown as Error)) keepLostTry(sent);
        const reason = await onFailure?.(thrown);
        if (reason !== undefined) return reason;
        throw thrown;
      }
    },
  });

  function keepLostTry(lost: Variables) {
    const tries = [...lostTries, lost];
    setLostTries(tries);
    if (record) lostTriesOf.set(record, tries);
  }

  /** Gives back the failure that the person has to see. */
  async function change(next: Variables): Promise<Error | null> {
    if (isSent.current) return null;
    isSent.current = true;
    try {
      onDone(await mutateAsync(next), next);
      return null;
    } catch (thrown) {
      const failure = thrown as Error;
      const end = describeEnd(failure);
      if (end === undefined) return failure;
      showToast(intl.formatMessage(end), "neutral");
      onClose();
      return null;
    } finally {
      isSent.current = false;
      refreshTeam(queryClient);
    }
  }

  // On another page nobody would see how the change ended. The end of the
  // session still leads to the sign-in.
  useBlocker({
    disabled: !isPending,
    shouldBlockFn: ({ current, next }) => {
      if (next.pathname === current.pathname || next.pathname === "/sign-in") {
        return false;
      }
      if (variables !== undefined) onStay?.(variables);
      return true;
    },
  });

  return {
    change,
    /** What is being sent. */
    pending: isPending ? variables : undefined,
    isPending,
    error,
    /** What `error` is about. */
    failed: error ? variables : undefined,
    /** What the API may have done, although no clear answer came. */
    lostTries,
    /** Forgets the last failure. */
    reset,
  };
}

export function isUnclear(error: Error | null): boolean {
  return (
    error !== null &&
    (!(error instanceof ApiError) || error.isWithoutClearAnswer)
  );
}

/** The refusals after which another try has no sense. */
function describeEnd(failure: Error): MessageDescriptor | undefined {
  if (!(failure instanceof ApiError)) return undefined;
  if (failure.hasCode("E-700004") || failure.hasCode("E-700007")) {
    return messages.gone;
  }
  // The answer to an earlier try was lost, and the form was changed after it.
  if (failure.hasCode("E-100009")) return messages.savedBefore;
  return undefined;
}

function refreshTeam(queryClient: QueryClient): void {
  for (const queryKey of [
    getListPlatformStaffQueryKey(),
    getListPlatformRolesQueryKey(),
    // The change can be about the person who made it.
    getGetPlatformSessionQueryKey(),
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}
