import { CheckIcon } from "@phosphor-icons/react";
import { useId } from "react";
import { CheckboxButton, CheckboxField } from "react-aria-components";
import styles from "./checkbox.module.css";

type CheckboxProps = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  description?: string;
  /** Looks disabled but keeps the focus, so that the description is read. */
  isReadOnly?: boolean;
};

export function Checkbox({
  label,
  value,
  onChange,
  description,
  isReadOnly = false,
}: CheckboxProps) {
  const helperId = useId();
  return (
    <CheckboxField
      isSelected={value}
      onChange={onChange}
      isReadOnly={isReadOnly}
      aria-describedby={description ? helperId : undefined}
      className={styles.field}
      // Pale text is allowed only on a field that says it is disabled.
      render={(rootProps) => (
        <div {...rootProps} aria-disabled={isReadOnly || undefined} />
      )}
    >
      <CheckboxButton className={`lumio-text-body-m ${styles.button}`}>
        <span className={styles.box}>
          {value && <CheckIcon aria-hidden className={styles.check} />}
        </span>
        <span className={styles.label}>{label}</span>
      </CheckboxButton>
      {description && (
        <div
          id={helperId}
          className={`lumio-text-caption ${styles.description}`}
        >
          {description}
        </div>
      )}
    </CheckboxField>
  );
}
