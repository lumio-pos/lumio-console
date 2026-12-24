import { createLink } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import styles from "./tabs.module.css";

type TabsProps = {
  /** Says what the tabs choose: "Status tagihan". */
  label: string;
  /** One TabLink for each. */
  children: ReactNode;
};

/** The views of one list. Links, because each view has an address. */
export function Tabs({ label, children }: TabsProps) {
  return (
    <nav aria-label={label} className={styles.tabs}>
      {children}
    </nav>
  );
}

type TabAnchorProps = {
  isSelected: boolean;
} & Omit<ComponentProps<"a">, "className" | "style">;

function TabAnchor({ isSelected, children, ...anchorProps }: TabAnchorProps) {
  return (
    <a
      {...anchorProps}
      // The router compares the whole address, and a search or a page in it is
      // not part of the choice.
      aria-current={isSelected ? "page" : undefined}
      // Firefox keeps :active, and so the pressed look, after a link is dragged.
      draggable={false}
      className={`lumio-text-label ${styles.tab}`}
    >
      {children}
    </a>
  );
}

export const TabLink = createLink(TabAnchor);
