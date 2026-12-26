import { createIntl } from "react-intl";
import { expect, test, vi } from "vitest";
import { deviceName } from "./device-name.ts";

const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
const windows = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const webkit = "AppleWebKit/537.36 (KHTML, like Gecko)";

test.each([
  [`${windows} ${webkit} Chrome/143.0.0.0 Safari/537.36`, "Chrome di Windows"],
  [
    `${windows} ${webkit} Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0`,
    "Edge di Windows",
  ],
  [
    "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0",
    "Firefox di Linux",
  ],
  [
    `${mac} AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15`,
    "Safari di Mac",
  ],
  [
    `Mozilla/5.0 (Linux; Android 10; K) ${webkit} Chrome/143.0.0.0 Mobile Safari/537.36`,
    "Chrome di Android",
  ],
  [`${windows} Something/1.0`, "Perangkat ini"],
  ["Something/1.0 Firefox/146.0", "Perangkat ini"],
])("%s is %s", (userAgent, name) => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  const intl = createIntl({ locale: "id", defaultLocale: "id" });

  expect(deviceName(intl)).toBe(name);
});
