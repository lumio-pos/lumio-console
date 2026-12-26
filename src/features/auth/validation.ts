import { defineMessages, type IntlShape } from "react-intl";
import * as v from "valibot";

const messages = defineMessages({
  emailEmpty: {
    id: "auth.email.empty",
    defaultMessage: "Tulis email kamu.",
  },
  emailMalformed: {
    id: "auth.email.malformed",
    defaultMessage: "Tulis email lengkap, misalnya nama@lumiopos.com.",
  },
  passwordEmpty: {
    id: "auth.password.empty",
    defaultMessage: "Tulis kata sandi kamu.",
  },
  passwordTooShort: {
    id: "auth.password.tooShort",
    defaultMessage: "Minimal 8 karakter.",
  },
  passwordTooLong: {
    id: "auth.password.tooLong",
    defaultMessage: "Maksimal 128 karakter.",
  },
  appCodeIncomplete: {
    id: "auth.appCode.incomplete",
    defaultMessage: "Tulis 6 angka dari aplikasi autentikator.",
  },
  recoveryCodeMalformed: {
    id: "auth.recoveryCode.malformed",
    defaultMessage: "Tulis kode pemulihan lengkap, 10 huruf dan angka.",
  },
  emailCodeMalformed: {
    id: "auth.emailCode.malformed",
    defaultMessage: "Tulis kode dari email lengkap, 10 huruf dan angka.",
  },
});

// Looser than the server on purpose. Valibot's email() and rfcEmail() refuse
// addresses the server takes, or let through a domain without a dot.
const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The server ignores spaces, hyphens and the letter case too.
const longCodeShape = /^(?:[\s-]*[a-z\d]){10}[\s-]*$/i;

export function emailField(intl: IntlShape) {
  const malformed = intl.formatMessage(messages.emailMalformed);
  return v.pipe(
    v.string(),
    v.trim(),
    v.nonEmpty(intl.formatMessage(messages.emailEmpty)),
    // One check, because Valibot goes on after a failed one, and the expression
    // takes minutes for a very long text.
    v.check(
      (email) => email.length <= 254 && emailShape.test(email),
      malformed,
    ),
  );
}

export function passwordField(intl: IntlShape) {
  return v.pipe(
    v.string(),
    v.nonEmpty(intl.formatMessage(messages.passwordEmpty)),
  );
}

export function newPasswordField(intl: IntlShape) {
  return v.pipe(
    v.string(),
    v.minCodePoints(8, intl.formatMessage(messages.passwordTooShort)),
    v.maxCodePoints(128, intl.formatMessage(messages.passwordTooLong)),
  );
}

/** For CodeField, which gives digits only. */
export function appCodeField(intl: IntlShape) {
  return v.pipe(
    v.string(),
    v.length(6, intl.formatMessage(messages.appCodeIncomplete)),
  );
}

export function recoveryCodeField(intl: IntlShape) {
  return longCodeField(intl.formatMessage(messages.recoveryCodeMalformed));
}

export function emailCodeField(intl: IntlShape) {
  return longCodeField(intl.formatMessage(messages.emailCodeMalformed));
}

function longCodeField(malformed: string) {
  return v.pipe(v.string(), v.regex(longCodeShape, malformed));
}
