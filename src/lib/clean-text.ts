/**
 * A text out of a table or a web page can bring a tab, a line break or a blank
 * without a width with it, which the API refuses.
 */
export function cleanText(text: string): string {
  return text.replaceAll(/[\p{Cc}\p{Zl}\p{Zp}\u200b]/gu, " ").trim();
}
