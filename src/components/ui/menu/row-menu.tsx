import { DotsThreeIcon } from "@phosphor-icons/react";
import { useLayoutEffect, useRef } from "react";
import { Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { defineMessage, useIntl } from "react-intl";
import { Button } from "../button/button.tsx";
import menuStyles from "./menu.module.css";
import styles from "./row-menu.module.css";

const nameMessage = defineMessage<{ name: string }>({
  id: "ui.rowMenu.name",
  defaultMessage: "Aksi untuk {name}",
});

type RowMenuProps = {
  /** What the row is about. */
  name: string;
  actions: { id: string; label: string; onAction: () => void }[];
  /** Not at the end of a row it has a border, like the buttons beside it. */
  variant?: "ghost" | "secondary";
  /** For the time that an action of this row is being sent. */
  isPending?: boolean;
};

/** What a person can do with a row, behind the three dots at its end. */
export function RowMenu({
  name,
  actions,
  variant = "ghost",
  isPending,
}: RowMenuProps) {
  const intl = useIntl();
  const ref = useRef<HTMLDivElement>(null);

  // The row can go away, and would drop the focus.
  useLayoutEffect(() => {
    const node = ref.current;
    return () => {
      if (node?.contains(document.activeElement)) {
        document.getElementById("content")?.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <div ref={ref}>
      <MenuTrigger>
        <Button
          variant={variant}
          size="small"
          isIconOnly
          icon={<DotsThreeIcon />}
          isPending={isPending}
        >
          {intl.formatMessage(nameMessage, { name })}
        </Button>
        <Popover
          placement="bottom end"
          offset={4}
          className={`${menuStyles.menu} ${styles.menu}`}
        >
          <Menu className={menuStyles.list}>
            {actions.map(({ id, label, onAction }) => (
              <MenuItem
                key={id}
                onAction={onAction}
                className={`lumio-text-body-m ${menuStyles.item}`}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
    </div>
  );
}
