import { createIntl } from "react-intl";
import { expect, test } from "vitest";
import { describeProblemField } from "./problem-field.ts";

const intl = createIntl({ locale: "id", onError: () => {} });

test.each([
  ["saleCreate.lines.0.quantity", "Jumlah barang di baris pertama"],
  ["saleCreate.lines.2.listUnitPrice", "Harga barang di baris ke-3"],
  ["saleCreate.lines.1.itemId", "Barang di baris ke-2"],
  ["saleCreate.tenders.0.amount", "Pembayaran"],
  ["saleCreate.totalAmount", "Total"],
  ["saleCreate.toString", "Bagian saleCreate.toString"],
  ["_root", "Bagian _root"],
])("names the place %s in words", (field, words) => {
  expect(describeProblemField(intl, field)).toBe(words);
});
