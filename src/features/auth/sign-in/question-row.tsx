import type { ReactNode } from "react";
import { FormattedMessage, type MessageDescriptor } from "react-intl";
import formStyles from "../components/auth-form.module.css";

type QuestionRowProps = {
  question: MessageDescriptor;
  /** The button that is the answer. */
  children: ReactNode;
};

export function QuestionRow({ question, children }: QuestionRowProps) {
  return (
    <div className={formStyles.row}>
      <span className={`lumio-text-body-m ${formStyles.question}`}>
        <FormattedMessage {...question} />
      </span>
      {children}
    </div>
  );
}
