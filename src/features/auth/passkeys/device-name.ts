import { defineMessage, defineMessages, type IntlShape } from "react-intl";

const onSystemMessage = defineMessage<{ browser: string; system: string }>({
  id: "auth.passkey.deviceName",
  defaultMessage: "{browser} di {system}",
});
const messages = defineMessages({
  unknown: {
    id: "auth.passkey.deviceName.unknown",
    defaultMessage: "Perangkat ini",
  },
});

// Every browser names those it comes from too, so the order counts.
const browsers = [
  [/Edg(?:e|A|iOS)?\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Version\/.*Safari\//, "Safari"],
] as const;
const systems = [
  [/Windows/, "Windows"],
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Macintosh/, "Mac"],
  [/Linux/, "Linux"],
] as const;

/** A first name for a new passkey, such as "Chrome di Windows". */
export function deviceName(intl: IntlShape): string {
  const { userAgent } = navigator;
  const find = (names: readonly (readonly [RegExp, string])[]) =>
    names.find(([pattern]) => pattern.test(userAgent))?.[1];
  const browser = find(browsers);
  const system = find(systems);
  return browser && system
    ? intl.formatMessage(onSystemMessage, { browser, system })
    : intl.formatMessage(messages.unknown);
}
