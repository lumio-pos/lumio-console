import { onTestFinished, vi } from "vitest";

type Ask = (options: {
  publicKey: { challenge: string };
  signal: AbortSignal;
}) => Promise<{ toJSON: () => Record<string, unknown> }>;

/** What a device answers, as the API gets it. */
export const newCredential = { id: "new", type: "public-key" };
export const usedCredential = { id: "used", type: "public-key" };

/** The person closed the dialog of the browser, or its time was over. */
export const closedDialog = () => new DOMException("Closed", "NotAllowedError");

/**
 * jsdom has no passkeys, so the app offers them only in a test that calls this.
 * The options stay as the API sends them.
 */
export function stubPasskeys() {
  const get = vi.fn<Ask>(() =>
    Promise.resolve({ toJSON: () => usedCredential }),
  );
  const create = vi.fn<Ask>(() =>
    Promise.resolve({ toJSON: () => newCredential }),
  );
  const parse = (options: unknown) => options;
  vi.stubGlobal(
    "PublicKeyCredential",
    Object.assign(function PublicKeyCredential() {}, {
      parseCreationOptionsFromJSON: parse,
      parseRequestOptionsFromJSON: parse,
    }),
  );
  Object.defineProperty(navigator, "credentials", {
    configurable: true,
    value: { get, create },
  });
  onTestFinished(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "credentials");
  });
  return { get, create };
}

/** A dialog that stays open until its signal ends it. */
export const openDialog: Ask = ({ signal }) =>
  new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason as Error));
  });
