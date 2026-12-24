import { ArrowLeftIcon, ArrowRightIcon } from "@phosphor-icons/react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { PAGE_SIZE } from "../../../lib/paged-list.ts";
import { Button } from "../button/button.tsx";
import styles from "./pagination.module.css";

const messages = defineMessages({
  name: { id: "ui.pagination.name", defaultMessage: "Halaman" },
  previous: {
    id: "ui.pagination.previous",
    defaultMessage: "Halaman sebelumnya",
  },
  next: { id: "ui.pagination.next", defaultMessage: "Halaman berikutnya" },
});
const rowMessages = defineMessages<{
  rows: { first: number; last: number; count: string };
}>({
  rows: {
    id: "ui.pagination.rows",
    defaultMessage: "Menampilkan {first, number}–{last, number} dari {count}",
  },
});

export type PaginationProps = {
  /** Counted from 1. */
  page: number;
  /** The rows of all pages together. */
  total: number;
  /** The same with the name of the rows: "58 toko". */
  count: string;
  onPageChange: (page: number) => void;
};

export function Pagination({
  page,
  total,
  count,
  onPageChange,
}: PaginationProps) {
  const intl = useIntl();
  if (total <= PAGE_SIZE) return null;

  const last = Math.min(page * PAGE_SIZE, total);
  return (
    <nav
      aria-label={intl.formatMessage(messages.name)}
      className={styles.pagination}
    >
      <p className={`lumio-text-body-m ${styles.rows}`}>
        <FormattedMessage
          {...rowMessages.rows}
          values={{ first: (page - 1) * PAGE_SIZE + 1, last, count }}
        />
      </p>
      <Button
        variant="secondary"
        size="small"
        icon={<ArrowLeftIcon />}
        isIconOnly
        isDisabled={page === 1}
        onPress={() => onPageChange(page - 1)}
      >
        <FormattedMessage {...messages.previous} />
      </Button>
      <Button
        variant="secondary"
        size="small"
        icon={<ArrowRightIcon />}
        isIconOnly
        isDisabled={last === total}
        onPress={() => onPageChange(page + 1)}
      >
        <FormattedMessage {...messages.next} />
      </Button>
    </nav>
  );
}
