import * as v from "valibot";

type DisplayNameRule = {
  maxLength: number;
  empty: string;
  tooLong: string;
};

/** The name of a person or a role, as the API takes it. */
export function displayName({ maxLength, empty, tooLong }: DisplayNameRule) {
  return v.pipe(
    v.string(),
    // A name out of a table or a web page can bring a tab, a line break or a
    // blank without a width with it, which the API refuses.
    v.transform((text) =>
      text.replaceAll(/[\p{Cc}\p{Zl}\p{Zp}\u200b]/gu, " ").trim(),
    ),
    v.nonEmpty(empty),
    v.maxCodePoints(maxLength, tooLong),
  );
}
