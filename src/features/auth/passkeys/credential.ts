type Json = Record<string, unknown>;

/** The dialog of the browser gave no passkey: it was closed, ran out of time or failed. */
export class PasskeyNotFinished extends Error {
  /** A new passkey was asked for on a device that has one for this person. */
  readonly isOnDevice: boolean;

  constructor(cause: unknown) {
    super("The browser gave no passkey", { cause });
    this.name = "PasskeyNotFinished";
    this.isOnDevice =
      cause instanceof DOMException && cause.name === "InvalidStateError";
  }
}

/** False also for a browser that is too old for the options of the API. */
export function canUsePasskeys(): boolean {
  return (
    typeof PublicKeyCredential === "function" &&
    typeof PublicKeyCredential.parseRequestOptionsFromJSON === "function" &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === "function"
  );
}

/** Asks for a passkey that the person has. `signal` closes the dialog. */
export function askForPasskey(
  options: Json,
  signal: AbortSignal,
): Promise<Json> {
  return toJson(
    () =>
      navigator.credentials.get({
        publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
          options as unknown as PublicKeyCredentialRequestOptionsJSON,
        ),
        signal,
      }),
    signal,
  );
}

/** Has the device make a passkey. `signal` closes the dialog. */
export function makePasskey(options: Json, signal: AbortSignal): Promise<Json> {
  return toJson(
    () =>
      navigator.credentials.create({
        publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(
          options as unknown as PublicKeyCredentialCreationOptionsJSON,
        ),
        signal,
      }),
    signal,
  );
}

async function toJson(
  open: () => Promise<Credential | null>,
  signal: AbortSignal,
): Promise<Json> {
  try {
    const credential = (await open()) as PublicKeyCredential;
    // The page can close in the moment in which the device answers.
    signal.throwIfAborted();
    return credential.toJSON() as unknown as Json;
  } catch (error) {
    throw new PasskeyNotFinished(error);
  }
}
