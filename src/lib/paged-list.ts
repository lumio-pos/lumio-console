import * as v from "valibot";

/** The rows on one page of a list. */
export const PAGE_SIZE = 50;

// For the address of a list. A missing or a broken part gets its default, so
// that a link that somebody cut off still opens the list.

/** The router reads digits in an address as a number. */
export const SearchText = v.optional(
  v.fallback(
    v.pipe(v.union([v.string(), v.number()]), v.transform(String)),
    "",
  ),
  "",
);

export const PageNumber = v.optional(
  v.fallback(v.pipe(v.number(), v.safeInteger(), v.minValue(1)), 1),
  1,
);

/** Of what a list is filtered by. */
export const FilterId = v.optional(
  v.fallback(v.optional(v.pipe(v.string(), v.uuid())), undefined),
);

/**
 * The `placeholderData` of a list: its last rows stay until the next ones are
 * there. A last answer without rows does not, because the page says why it was
 * empty.
 */
export function keepRows<Body extends { result: unknown[] }>(
  last: Body | undefined,
): Body | undefined {
  return last && last.result.length > 0 ? last : undefined;
}
