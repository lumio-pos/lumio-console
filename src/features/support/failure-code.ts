import { defineMessage, defineMessages, type IntlShape } from "react-intl";

const messages = defineMessages({
  "E-200002": {
    id: "support.failureCode.unknownType",
    defaultMessage:
      "Jenis operasi tidak dikenal. Biasanya aplikasi kasir terlalu lama.",
  },
  "E-200003": {
    id: "support.failureCode.unreadable",
    defaultMessage: "Isi operasi tidak terbaca server.",
  },
  "E-200004": {
    id: "support.failureCode.taken",
    defaultMessage: "Nomor operasi ini sudah dipakai operasi lain.",
  },
});
const otherMessage = defineMessage({
  id: "support.failureCode.other",
  defaultMessage: "Kode ini belum dikenal console.",
});

/** Why the server put an operation aside. A newer API can know more codes. */
export function describeFailureCode(intl: IntlShape, code: string): string {
  return intl.formatMessage(
    Object.hasOwn(messages, code)
      ? messages[code as keyof typeof messages]
      : otherMessage,
  );
}
