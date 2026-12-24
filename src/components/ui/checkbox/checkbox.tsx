import { CheckIcon } from "@phosphor-icons/react";
import { CheckboxButton, CheckboxField } from "react-aria-components";
import styles from "./checkbox.module.css";

type CheckboxProps = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

export function Checkbox({ label, value, onChange }: CheckboxProps) {
  return (
    <CheckboxField
      isSelected={value}
      onChange={onChange}
      className={styles.field}
    >
      <CheckboxButton className={`lumio-text-body-m ${styles.button}`}>
        <span className={styles.box}>
          {value && <CheckIcon aria-hidden className={styles.check} />}
        </span>
        <span className={styles.label}>{label}</span>
      </CheckboxButton>
    </CheckboxField>
  );
}
