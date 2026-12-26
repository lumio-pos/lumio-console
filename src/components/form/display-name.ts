import * as v from "valibot";
import { cleanText } from "../../lib/clean-text.ts";

type DisplayNameRule = {
  maxLength: number;
  empty: string;
  tooLong: string;
};

/** A name that a person types, as the API takes it. */
export function displayName({ maxLength, empty, tooLong }: DisplayNameRule) {
  return v.pipe(
    v.string(),
    v.transform(cleanText),
    v.nonEmpty(empty),
    v.maxCodePoints(maxLength, tooLong),
  );
}
