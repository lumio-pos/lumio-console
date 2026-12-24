import { CheckIcon } from "@phosphor-icons/react";
import { ListBox, ListBoxItem, Popover } from "react-aria-components";
import menuStyles from "../menu/menu.module.css";
import styles from "./select.module.css";

export type SelectOption<Value extends string = string> = {
  value: Value;
  name: string;
};

/** Belongs in a Select of React Aria. As wide as the field that opens it. */
export function SelectMenu({ options }: { options: SelectOption[] }) {
  return (
    <Popover className={`${menuStyles.menu} ${styles.menu}`}>
      <ListBox className={menuStyles.list}>
        {options.map(({ value, name }) => (
          <ListBoxItem
            key={value}
            id={value}
            textValue={name}
            className={`lumio-text-body-m ${menuStyles.item}`}
          >
            {({ isSelected }) => (
              <>
                <span className={menuStyles.text}>{name}</span>
                {isSelected && (
                  <CheckIcon aria-hidden className={menuStyles.icon} />
                )}
              </>
            )}
          </ListBoxItem>
        ))}
      </ListBox>
    </Popover>
  );
}
