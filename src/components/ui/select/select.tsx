import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import {
  Button,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
} from "react-aria-components";
import styles from "./select.module.css";

type SelectProps<Value extends string> = {
  /** Only spoken, so each name has to say what it is about. */
  label: string;
  options: { value: Value; name: string }[];
  value: Value;
  onChange: (value: Value) => void;
};

/** One choice out of a few, such as the order of a list. */
export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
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
        <SelectValue className={styles.value} />
        <CaretDownIcon aria-hidden className={styles.icon} />
      </Button>
      <Popover className={styles.popover}>
        <ListBox className={styles.options}>
          {options.map((option) => (
            <ListBoxItem
              key={option.value}
              id={option.value}
              textValue={option.name}
              className={`lumio-text-body-m ${styles.option}`}
            >
              {({ isSelected }) => (
                <>
                  <span className={styles.name}>{option.name}</span>
                  {isSelected && (
                    <CheckIcon aria-hidden className={styles.icon} />
                  )}
                </>
              )}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
