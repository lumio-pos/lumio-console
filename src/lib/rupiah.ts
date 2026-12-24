const wholeNumber = new Intl.NumberFormat("id-ID");

/** Writes whole rupiah as the design system does, with a no-break space. */
export function formatRupiah(amount: number): string {
  // Not the currency style of Intl, whose space depends on the browser.
  return `Rp\u00a0${wholeNumber.format(amount)}`;
}
