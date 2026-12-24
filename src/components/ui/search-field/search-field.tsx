import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import { useRouterState } from "@tanstack/react-router";
import { useEffect, useEffectEvent, useState } from "react";
import {
  Button,
  Input,
  SearchField as AriaSearchField,
} from "react-aria-components";
import { defineMessages, useIntl } from "react-intl";
import fieldStyles from "../text-field/text-field.module.css";
import styles from "./search-field.module.css";

const messages = defineMessages({
  clear: { id: "ui.searchField.clear", defaultMessage: "Hapus pencarian" },
});

const WAIT_MS = 300;

type SearchFieldProps = {
  /** Says in the empty field what can be found. */
  label: string;
  /** The search in the address. */
  value: string;
  /** Has to put the text in the address. Not called for every key. */
  onSearch: (text: string) => void;
};

export function SearchField({ label, value, onSearch }: SearchFieldProps) {
  const intl = useIntl();
  // This page stays until the next one has loaded, and a search would lead back
  // to it.
  const isLeaving = useRouterState({
    select: ({ location, resolvedLocation = location }) =>
      location.pathname !== resolvedLocation.pathname,
  });
  const [typed, setTyped] = useState(value);
  const [asked, setAsked] = useState(value);
  const [lastValue, setLastValue] = useState(value);

  // The address follows what is typed here, a moment later. Only a change that
  // comes from elsewhere, such as Back or the menu, replaces the text.
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== asked) {
      setAsked(value);
      setTyped(value);
    }
  }

  function search(text: string) {
    setAsked(text);
    onSearch(text);
  }

  const searchAfterWait = useEffectEvent(search);
  const text = typed.trim();
  useEffect(() => {
    if (text === asked || isLeaving) return;
    const timer = setTimeout(() => searchAfterWait(text), WAIT_MS);
    return () => clearTimeout(timer);
  }, [text, asked, isLeaving]);

  return (
    <AriaSearchField
      aria-label={label}
      className={styles.field}
      value={typed}
      onChange={setTyped}
      onSubmit={() => search(text)}
      onClear={() => search("")}
    >
      <div className={`${fieldStyles.box} ${styles.box}`}>
        <MagnifyingGlassIcon aria-hidden className={styles.searchIcon} />
        <Input
          className={`lumio-text-body-l ${fieldStyles.input} ${styles.input}`}
          placeholder={label}
          // A name of a shop is no word of a dictionary.
          spellCheck={false}
          autoComplete="off"
        />
        <Button
          className={styles.clear}
          // React Aria has no Indonesian name for it.
          aria-label={intl.formatMessage(messages.clear)}
        >
          <XIcon aria-hidden className={styles.clearIcon} />
        </Button>
        <div className={fieldStyles.border} />
      </div>
    </AriaSearchField>
  );
}
