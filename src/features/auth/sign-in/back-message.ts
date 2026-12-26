import { defineMessages, type MessageDescriptor } from "react-intl";

const messages = defineMessages({
  changeEmail: { id: "auth.signIn.changeEmail", defaultMessage: "Ubah email" },
  toFirstPage: {
    id: "auth.signIn.secondStep.back",
    defaultMessage: "Kembali ke halaman masuk",
  },
});

/** Of the way back from the second step. After Google there is no email. */
export function backMessage(email: string): MessageDescriptor {
  return email ? messages.changeEmail : messages.toFirstPage;
}
