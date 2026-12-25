import { defineMessages, type IntlShape } from "react-intl";
import * as v from "valibot";
import { cleanText } from "../../lib/clean-text.ts";

const messages = defineMessages({
  empty: { id: "shops.reason.empty", defaultMessage: "Tulis alasannya dulu." },
  long: {
    id: "shops.reason.long",
    defaultMessage: "Tulis alasan paling panjang 200 karakter.",
  },
});

/** Why something was done to a shop, as the API takes it. */
export function reasonSchema(intl: IntlShape) {
  return v.pipe(
    v.string(),
    v.transform(cleanText),
    v.nonEmpty(intl.formatMessage(messages.empty)),
    v.maxCodePoints(200, intl.formatMessage(messages.long)),
  );
}
