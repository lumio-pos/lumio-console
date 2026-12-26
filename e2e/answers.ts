import type {
  ErrorBody,
  PlatformAuditActor,
  PlatformAuditEntry,
  PlatformGoogleRequest,
  PlatformInvoice,
  PlatformPasskey,
  PlatformPasskeyRequest,
  PlatformRole,
  PlatformSession,
  PlatformSetup,
  PlatformSetupResult,
  PlatformSignInMethods,
  PlatformSignInStep,
  PlatformStaff,
  PlatformTenant,
  PlatformTenantDetail,
} from "../src/lib/api/generated/model/index.valibot.ts";
import type { ErrorCode } from "../src/lib/api/request.ts";

export type Answer<Body> = {
  status: number;
  body: Body;
  released?: Promise<void>;
};

type Result =
  | PlatformGoogleRequest
  | PlatformPasskey[]
  | PlatformPasskey
  | PlatformPasskeyRequest
  | PlatformSession
  | PlatformSetup
  | PlatformSetupResult
  | PlatformSignInMethods
  | PlatformSignInStep
  | PlatformStaff[]
  | PlatformStaff
  | PlatformRole[]
  | PlatformTenant[]
  | PlatformTenantDetail
  | PlatformInvoice[]
  | PlatformInvoice
  | PlatformAuditEntry[]
  | PlatformAuditActor[]
  | null;

/** A list fits on one page unless `meta` says something else. */
export function ok<R extends Result>(
  result: R,
  meta: {
    total?: number;
    hasMore?: boolean;
    nextCursor?: string;
  } = Array.isArray(result) ? { total: result.length } : {},
) {
  return {
    status: 200,
    body: {
      success: true as const,
      message: "OK.",
      meta,
      errors: [],
      result,
    },
  };
}

export function fail(
  status: number,
  code: ErrorCode,
  { retryAfterSeconds }: { retryAfterSeconds?: number } = {},
): Answer<ErrorBody> {
  return {
    status,
    body: {
      success: false,
      message: "The request failed.",
      meta: { retryAfterSeconds },
      errors: [{ code, field: "_root", message: "The request failed." }],
      result: null,
    },
  };
}

/** The answer waits until the test calls `release()`. */
export function held<Body>(answer: Answer<Body>) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { ...answer, released, release };
}
