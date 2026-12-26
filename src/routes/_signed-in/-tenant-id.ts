import * as v from "valibot";

const Uuid = v.pipe(v.string(), v.uuid());

/**
 * Anything else is an address without a page. It must not get into the path of
 * a request, where ".." would lead to another operation.
 */
export function parseTenantId({ tenantId }: { tenantId: string }) {
  return v.is(Uuid, tenantId) ? { tenantId } : (false as const);
}
