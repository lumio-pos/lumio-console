import { onTestFinished, vi } from "vitest";
import { createExample } from "../../draft/extend.handlers.ts";
import { addSupport, SHOP_ID } from "../../draft/support.handlers.ts";
import { noteRequest } from "../lib/api/idle.ts";
import { apiServer } from "./api-server.ts";
import { renderApp } from "./render-app.tsx";

export const SHOP_PATH = `/shops/${SHOP_ID}`;
export const SALES_PATH = `${SHOP_PATH}/sales`;

/** The example shop at 14.40 on 24 December in WIB, with a clock to move. */
export function startSupport(
  signedInAs: "Intan Permata" | "Maya Kartika" = "Intan Permata",
) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-24T07:40:00Z") });
  onTestFinished(() => void vi.useRealTimers());
  const draft = addSupport(createExample({ signedInAs }));
  apiServer.use(...draft.allHandlers);
  return {
    ...draft,
    open: renderApp,
    /** What the log says about reads of the sales, the first one first. */
    reads: () =>
      draft.log
        .map(({ action }) => action)
        .filter((action) => /\.(list|open)_/.test(action))
        .toReversed(),
    /** Another tab stays in use, or the console closes after 30 minutes. */
    passMinutes: (minutes: number) => {
      vi.setSystemTime(Date.now() + minutes * 60_000);
      noteRequest();
    },
  };
}
