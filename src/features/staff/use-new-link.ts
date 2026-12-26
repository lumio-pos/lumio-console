import { useState } from "react";
import { defineMessage, useIntl } from "react-intl";
import { useToast } from "../../components/ui/toast/use-toast.ts";
import {
  createPlatformSetupLink,
  listPlatformStaff,
} from "../../lib/api/generated/endpoints.ts";
import type { PlatformStaff } from "../../lib/api/generated/model/index.valibot.ts";
import { isUnclear } from "../../lib/api/request.ts";
import { useTeamChange } from "./use-team-change.ts";
import { WHOLE_LIST } from "./whole-list.ts";

/**
 * What the read before a link has found: somebody who had no access has some
 * now, or somebody has access although a link to them may have gone out.
 */
export type LinkNews = "justActivated" | "hasAccess";

const doneMessage = defineMessage<{ name: string; email: string }>({
  id: "staff.newLink.done",
  defaultMessage: "Link baru untuk {name} dikirim ke {email}",
});
const busyMessage = defineMessage<{ name: string }>({
  id: "staff.newLink.busy",
  defaultMessage: "Link untuk {name} masih dikirim. Tunggu sebentar.",
});

/**
 * A new set-up link ends the access of a person who has some. So it goes out
 * without a question only to a person who has none, also right before it is
 * sent. After a try without a clear answer nobody knows that any more, so the
 * person is read again too.
 */
export function useNewLink() {
  const intl = useIntl();
  const showToast = useToast();
  const [question, setQuestion] = useState<{
    person: PlatformStaff;
    /** Why it is asked again. */
    news?: LinkNews;
  } | null>(null);
  const close = () => setQuestion(null);

  function sayBusy({ name }: PlatformStaff) {
    showToast(intl.formatMessage(busyMessage, { name }), "neutral");
  }

  const { change, pending, error, lostTries, reset } = useTeamChange({
    check: async (
      person: PlatformStaff,
    ): Promise<PlatformStaff | null | undefined> => {
      if (person.hasAccess && !lostTries.includes(person)) return undefined;
      const { result } = await listPlatformStaff(WHOLE_LIST);
      const now = result.find(({ id }) => id === person.id);
      return now?.hasAccess ? now : undefined;
    },
    send: async (person) => {
      await createPlatformSetupLink(person.id);
      return null;
    },
    onDone: (active, { name, email, hasAccess }) => {
      if (active) {
        setQuestion({
          person: active,
          news: hasAccess ? "hasAccess" : "justActivated",
        });
        return;
      }
      showToast(intl.formatMessage(doneMessage, { name, email }));
      close();
    },
    onClose: close,
    onStay: sayBusy,
  });

  async function request(person: PlatformStaff): Promise<void> {
    if (pending) {
      sayBusy(pending);
      return;
    }
    reset();
    // The dialog also says why a link did not go out.
    if (person.hasAccess || (await change(person))) {
      setQuestion({ person });
    }
  }

  return {
    request,
    /** What the dialog asks, or null while it is closed. */
    question,
    /** The person has read what the link ends. */
    confirm: () => {
      if (question) void change(question.person);
    },
    pendingId: pending?.id,
    error,
    /** The link of the question may have gone out. */
    isUnknown:
      isUnclear(error) &&
      question !== null &&
      lostTries.includes(question.person),
    close,
  };
}
