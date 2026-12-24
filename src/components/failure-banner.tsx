import { defineMessages, FormattedMessage } from "react-intl";
import { ApiError } from "../lib/api/request.ts";
import { useWaitMinutes } from "../lib/use-wait-minutes.ts";
import { StatusBanner } from "./ui/status-banner/status-banner.tsx";

const messages = defineMessages({
  noAnswer: {
    id: "app.failure.noAnswer",
    defaultMessage:
      "Tidak bisa terhubung ke Lumio. Cek internetmu, lalu coba lagi.",
  },
  busy: {
    id: "app.failure.busy",
    defaultMessage: "Server sedang sibuk. Coba lagi sebentar lagi.",
  },
  outage: {
    id: "app.failure.outage",
    defaultMessage: "Lumio sedang ada gangguan. Coba lagi beberapa menit lagi.",
  },
  roleChanged: {
    id: "app.failure.roleChanged",
    defaultMessage: "Peranmu baru saja berubah. Muat ulang halaman ini.",
  },
  brokenPage: {
    id: "app.failure.brokenPage",
    defaultMessage: "Halaman ini bermasalah. Muat ulang, lalu coba lagi.",
  },
});
const rateLimitMessages = defineMessages<{
  tooManyAttempts: { minutes: number };
}>({
  tooManyAttempts: {
    id: "app.failure.tooManyAttempts",
    defaultMessage: "Terlalu banyak percobaan. Coba lagi {minutes} menit lagi.",
  },
});

/** Says what to do after a request that failed for a reason any page can meet. */
export function FailureBanner({ error }: { error: Error | null }) {
  const waitMinutes = useWaitMinutes(error);

  if (error === null || waitMinutes === 0) return null;
  if (waitMinutes !== null) {
    return (
      <StatusBanner tone="warning">
        <FormattedMessage
          {...rateLimitMessages.tooManyAttempts}
          values={{ minutes: waitMinutes }}
        />
      </StatusBanner>
    );
  }
  const { tone, message } = describeFailure(error);
  return (
    <StatusBanner tone={tone}>
      <FormattedMessage {...message} />
    </StatusBanner>
  );
}

function describeFailure(error: Error) {
  // Anything else is a bug of the app, and the person must not sit before a
  // silent page.
  if (!(error instanceof ApiError)) {
    return { tone: "warning", message: messages.outage } as const;
  }
  if (error.status === null) {
    return { tone: "warning", message: messages.noAnswer } as const;
  }
  if (error.hasCode("E-110009")) {
    return { tone: "warning", message: messages.busy } as const;
  }
  // While the console is switched off, the API knows none of its paths.
  if (error.isWithoutClearAnswer || error.hasCode("E-100002")) {
    return { tone: "warning", message: messages.outage } as const;
  }
  // The page offers only what the role could do when it opened.
  if (error.hasCode("E-110011")) {
    return { tone: "error", message: messages.roleChanged } as const;
  }
  return { tone: "error", message: messages.brokenPage } as const;
}
