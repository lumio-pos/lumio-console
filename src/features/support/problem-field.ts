import { defineMessage, defineMessages, type IntlShape } from "react-intl";

type Line = { line: number };

const LINE = "{line, plural, =1 {baris pertama} other {baris ke-#}}";

const lineMessages = defineMessages<{
  quantity: Line;
  listUnitPrice: Line;
  other: Line;
}>({
  quantity: {
    id: "support.problem.quantity",
    defaultMessage: `Jumlah barang di ${LINE}`,
  },
  listUnitPrice: {
    id: "support.problem.price",
    defaultMessage: `Harga barang di ${LINE}`,
  },
  other: { id: "support.problem.line", defaultMessage: `Barang di ${LINE}` },
});
const partMessages = defineMessages({
  tenders: { id: "support.problem.tenders", defaultMessage: "Pembayaran" },
  totalAmount: { id: "support.problem.total", defaultMessage: "Total" },
  soldAt: { id: "support.problem.soldAt", defaultMessage: "Waktu penjualan" },
  staffId: { id: "support.problem.staff", defaultMessage: "Kasir" },
});
const unknownMessage = defineMessage<{ field: string }>({
  id: "support.problem.unknown",
  defaultMessage: "Bagian {field}",
});

/**
 * The place that the server could not read, in words. The API names it as a
 * path, such as "saleCreate.lines.0.quantity".
 */
export function describeProblemField(intl: IntlShape, field: string): string {
  // The first part repeats the type of the operation.
  const [, part = "", index, name] = field.split(".");
  if (part === "lines" && /^\d+$/.test(index ?? "")) {
    const message =
      name === "quantity" || name === "listUnitPrice"
        ? lineMessages[name]
        : lineMessages.other;
    return intl.formatMessage(message, { line: Number(index) + 1 });
  }
  return Object.hasOwn(partMessages, part)
    ? intl.formatMessage(partMessages[part as keyof typeof partMessages])
    : intl.formatMessage(unknownMessage, { field });
}
