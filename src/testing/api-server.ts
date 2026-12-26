import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll } from "vitest";
import type {
  EmptySuccessBody,
  ErrorBody,
  PlatformAuditActorListBody,
  PlatformAuditEntryListBody,
  PlatformFailedOperationBody,
  PlatformGoogleRequestBody,
  PlatformInvoiceBody,
  PlatformInvoiceListBody,
  PlatformPasskeyBody,
  PlatformPasskeyListBody,
  PlatformPasskeyRequestBody,
  PlatformRoleBody,
  PlatformRoleListBody,
  PlatformSessionBody,
  PlatformSetupBody,
  PlatformSetupResultBody,
  PlatformSignInMethodsBody,
  PlatformSignInStepBody,
  PlatformStaffBody,
  PlatformStaffListBody,
  PlatformTenantDetailBody,
  PlatformTenantListBody,
} from "../lib/api/generated/model/index.valibot.ts";
import type { ErrorCode } from "../lib/api/request.ts";

type SuccessBody =
  | PlatformAuditActorListBody
  | PlatformAuditEntryListBody
  | PlatformFailedOperationBody
  | PlatformGoogleRequestBody
  | PlatformInvoiceBody
  | PlatformInvoiceListBody
  | PlatformPasskeyBody
  | PlatformPasskeyListBody
  | PlatformPasskeyRequestBody
  | PlatformRoleBody
  | PlatformRoleListBody
  | PlatformSessionBody
  | PlatformSetupBody
  | PlatformSetupResultBody
  | PlatformSignInMethodsBody
  | PlatformSignInStepBody
  | PlatformStaffBody
  | PlatformStaffListBody
  | PlatformTenantDetailBody
  | PlatformTenantListBody
  | EmptySuccessBody;

/** Importing this file starts the server for the tests of the importing file. */
export const apiServer = setupServer(
  // Every test that opens the start page asks for the shops.
  http.get("/api/platform/tenants", () => ok([], { total: 0 })),
  // The sign-in page asks before it shows.
  http.get("/api/platform/auth/sign-in/methods", () =>
    ok({ google: true, apple: false }),
  ),
  // The page of a shop asks for them too.
  http.get("/api/platform/invoices", () => ok([], { total: 0 })),
);

beforeAll(() => apiServer.listen({ onUnhandledFrame: "error" }));
afterEach(() => apiServer.resetHandlers());
afterAll(() => apiServer.close());

/** `meta` is for a list with pages. */
export function ok(
  result: SuccessBody["result"],
  meta: PlatformTenantListBody["meta"] = {},
) {
  const envelope = {
    success: true,
    message: "OK.",
    meta,
    errors: [],
  } satisfies Omit<SuccessBody, "result">;
  return HttpResponse.json({ ...envelope, result });
}

export function fail(
  status: number,
  code: ErrorCode,
  {
    retryAfterSeconds,
    field = "_root",
  }: { retryAfterSeconds?: number; field?: string } = {},
) {
  const body: ErrorBody = {
    success: false,
    message: "The request failed.",
    meta: { retryAfterSeconds },
    errors: [{ code, field, message: "The request failed." }],
    result: null,
  };
  return HttpResponse.json(body, { status });
}
