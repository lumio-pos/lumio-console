import { CaretDownIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useId, useState } from "react";
import {
  Button,
  FieldError,
  Label,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import { SelectMenu, type SelectOption } from "../select/select-menu.tsx";
import fieldStyles from "../text-field/text-field.module.css";
import styles from "./select-field.module.css";

type SelectFieldProps = {
  label: string;
  name: string;
  /** The one of an option, or empty. */
  value: string;
  onChange: (value: string) => void;
  /** The error takes its place. */
  description?: string;
  error?: string;
  /** Looks disabled but keeps the focus, for the time a form is being sent. */
  isReadOnly?: boolean;
  options: SelectOption[];
  /** Shows as long as nothing is chosen. */
  placeholder: string;
};

/** A choice in a form. */
export function SelectField({
  label,
  name,
  value,
  onChange,
  description,
  error,
  isReadOnly = false,
  options,
  placeholder,
}: SelectFieldProps) {
  const helperId = useId();
  const helper = error ? undefined : description;
  const [isOpen, setIsOpen] = useState(false);
  const text =
    options.find((option) => option.value === value)?.name ?? placeholder;

  return (
    <AriaSelect
      value={value || null}
      onChange={(key) => {
        // The arrow keys and letters also choose while the menu is closed.
        if (!isReadOnly && key !== null) onChange(String(key));
      }}
      isOpen={isOpen}
      onOpenChange={(isAsked) => setIsOpen(isAsked && !isReadOnly)}
      isInvalid={Boolean(error)}
      validationBehavior="aria"
      aria-describedby={helper ? helperId : undefined}
      className={fieldStyles.field}
      // React Aria knows no read-only select, and a disabled one would lose the
      // focus.
      data-readonly={isReadOnly || undefined}
      render={(rootProps) => (
        <div {...rootProps} aria-disabled={isReadOnly || undefined} />
      )}
    >
      <Label className={`lumio-text-body-m ${fieldStyles.label}`}>
        {label}
      </Label>
      <Button
        name={name}
        aria-disabled={isReadOnly || undefined}
        className={`lumio-text-body-l ${styles.trigger}`}
      >
        <SelectValue className={styles.text}>
          {/* The line is cut when the field is too narrow. */}
          <span title={text}>{text}</span>
        </SelectValue>
        <CaretDownIcon aria-hidden className={styles.caret} />
      </Button>
      <SelectMenu options={options} />
      {helper && (
        <div
          id={helperId}
          className={`lumio-text-body-m ${fieldStyles.helper}`}
        >
          {helper}
        </div>
      )}
      <FieldError className={`lumio-text-body-m ${fieldStyles.error}`}>
        <WarningCircleIcon aria-hidden className={fieldStyles.errorIcon} />
        <span className={fieldStyles.errorText}>{error}</span>
      </FieldError>
    </AriaSelect>
  );
}
