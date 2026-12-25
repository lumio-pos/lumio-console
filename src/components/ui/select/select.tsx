import { CaretDownIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import {
  Button,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import { SelectMenu, type SelectOption } from "./select-menu.tsx";
import styles from "./select.module.css";

type SelectProps<Value extends string> = {
  /** Only spoken, so each name has to say what it is about. */
  label: string;
  options: SelectOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** Stands before the value. */
  icon?: ReactNode;
};

/** One choice out of a few, such as the order of a list. */
export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
  icon,
}: SelectProps<Value>) {
  return (
    <AriaSelect
      aria-label={label}
      value={value}
      onChange={(key) => {
        const chosen = options.find((option) => option.value === key);
        if (chosen) onChange(chosen.value);
      }}
    >
      <Button className={`lumio-text-body-l ${styles.button}`}>
        {icon && (
          <span aria-hidden className={styles.leading}>
            {icon}
          </span>
        )}
        <SelectValue className={styles.value} />
        <CaretDownIcon aria-hidden className={styles.icon} />
      </Button>
      <SelectMenu options={options} />
    </AriaSelect>
  );
}
