import { defineMessage, defineMessages, type IntlShape } from "react-intl";
import type {
  SaleTender,
  SaleTenderSummary,
} from "../../lib/api/generated/model/index.valibot.ts";
import { formatRupiah } from "../../lib/rupiah.ts";

const kindMessages = defineMessages({
  cash: { id: "support.tender.cash", defaultMessage: "Tunai" },
  edc_card: { id: "support.tender.card", defaultMessage: "Kartu" },
  edc_qris: { id: "support.tender.edcQris", defaultMessage: "QRIS" },
  static_qris: { id: "support.tender.staticQris", defaultMessage: "QRIS" },
  bank_transfer: { id: "support.tender.transfer", defaultMessage: "Transfer" },
});
/** A newer API can have more kinds. Its own name then says what it was. */
function tenderName(
  intl: IntlShape,
  { kind, name }: Pick<SaleTender, "kind" | "name">,
): string {
  return Object.hasOwn(kindMessages, kind)
    ? intl.formatMessage(kindMessages[kind])
    : name;
}

const changeMessage = defineMessage<{ paid: string; change: string }>({
  id: "support.tender.change",
  defaultMessage: "{paid}, kembali {change}",
});

/** "Tunai", or every kind once for a sale that was paid in parts. */
export function tenderNames(
  intl: IntlShape,
  tenders: SaleTenderSummary[],
): string {
  const names = new Set(tenders.map((tender) => tenderName(intl, tender)));
  return [...names].join(", ") || "—";
}

/** "Tunai Rp 100.000, kembali Rp 38.000": what each payment brought. */
export function describeTender(intl: IntlShape, tender: SaleTender): string {
  const { amount, tenderedAmount } = tender;
  const handedOver = tenderedAmount ?? amount;
  const paid = `${tenderName(intl, tender)} ${formatRupiah(handedOver)}`;
  return handedOver > amount
    ? intl.formatMessage(changeMessage, {
        paid,
        change: formatRupiah(handedOver - amount),
      })
    : paid;
}
