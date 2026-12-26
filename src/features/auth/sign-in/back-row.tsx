import { ArrowLeftIcon } from "@phosphor-icons/react";
import { FormattedMessage, type MessageDescriptor } from "react-intl";
import { Button } from "../../../components/ui/button/button.tsx";
import formStyles from "../components/auth-form.module.css";
import { firstClickOnly } from "./second-click.ts";

type BackRowProps = {
  label: MessageDescriptor;
  isDisabled: boolean;
  onBack: () => void;
};

/** The way back to the first page of the sign-in. */
export function BackRow({ label, isDisabled, onBack }: BackRowProps) {
  return (
    <div className={formStyles.row}>
      <Button
        variant="ghost"
        size="small"
        icon={<ArrowLeftIcon />}
        isDisabled={isDisabled}
        onClick={firstClickOnly(onBack)}
      >
        <FormattedMessage {...label} />
      </Button>
    </div>
  );
}
