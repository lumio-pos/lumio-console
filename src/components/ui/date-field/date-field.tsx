import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarBlankIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useContext, useEffect, useEffectEvent, useId, useRef } from "react";
import { flushSync } from "react-dom";
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarStateContext,
  type DateValue,
  Dialog,
  DialogTrigger,
  Heading,
  Popover,
} from "react-aria-components";
import { defineMessage, defineMessages, useIntl } from "react-intl";
import { todayInWib } from "../../../lib/wib.ts";
import fieldStyles from "../text-field/text-field.module.css";
import styles from "./date-field.module.css";

const messages = defineMessages({
  placeholder: {
    id: "ui.dateField.placeholder",
    defaultMessage: "Pilih tanggal",
  },
  previous: {
    id: "ui.dateField.previous",
    defaultMessage: "Bulan sebelumnya",
  },
  next: { id: "ui.dateField.next", defaultMessage: "Bulan berikutnya" },
});
const todayMessage = defineMessage<{ date: string }>({
  id: "ui.dateField.today",
  defaultMessage: "Hari ini, {date}",
});

/** A date of React Aria without an hour. */
export type Day = Exclude<DateValue, { hour: number }>;

type DateFieldProps = {
  label: string;
  name: string;
  /**
   * The object of the calendar, whose `toString` gives a date of the API, such
   * as "2027-01-10". Only a package that this app does not have can make one
   * out of a text.
   */
  value: Day | null;
  onChange: (value: Day) => void;
  /** The error takes its place. */
  description?: string;
  error?: string;
  isDisabled?: boolean;
  autoFocus?: boolean;
};

/**
 * Without a value React Aria starts on today by the clock of the computer, and
 * Enter would pick that day. Comes after the grid, whose cell takes the focus
 * first and makes its own day the one to start on.
 */
function StartOnTodayInWib() {
  const calendar = useContext(CalendarStateContext);
  const start = useEffectEvent(() => {
    if (!calendar || calendar.value) return;
    const [year, month, day] = todayInWib().split("-").map(Number);
    calendar.setFocusedDate(calendar.focusedDate.set({ year, month, day }));
  });
  useEffect(() => start(), []);
  return null;
}

/** A day that is picked in a calendar. */
export function DateField({
  label,
  name,
  value,
  onChange,
  description,
  error,
  isDisabled = false,
  autoFocus,
}: DateFieldProps) {
  const intl = useIntl();
  const labelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const buttonId = useId();
  const valueId = useId();
  const helperId = useId();

  /** A day has no hour, so the time zone must not move it. */
  function formatDay(day: Day, options: Intl.DateTimeFormatOptions) {
    return intl.formatDate(day.toString(), { ...options, timeZone: "UTC" });
  }

  return (
    <div
      className={fieldStyles.field}
      data-invalid={error ? "" : undefined}
      data-readonly={isDisabled ? "" : undefined}
    >
      <label
        id={labelId}
        htmlFor={buttonId}
        className={`lumio-text-body-m ${fieldStyles.label}`}
      >
        {label}
      </label>
      <DialogTrigger>
        <Button
          ref={buttonRef}
          id={buttonId}
          name={name}
          isDisabled={isDisabled}
          autoFocus={autoFocus}
          aria-labelledby={`${labelId} ${valueId}`}
          aria-describedby={error || description ? helperId : undefined}
          className={`lumio-text-body-l ${fieldStyles.box} ${styles.button}`}
        >
          <span
            id={valueId}
            className={`${styles.value} ${value ? "" : styles.placeholder}`}
          >
            {value
              ? formatDay(value, { dateStyle: "medium" })
              : intl.formatMessage(messages.placeholder)}
          </span>
          <CalendarBlankIcon aria-hidden className={styles.icon} />
          <span className={fieldStyles.border} />
        </Button>
        <Popover placement="bottom end" className={styles.popover}>
          <Dialog aria-labelledby={labelId} className={styles.dialog}>
            {({ close }) => (
              <Calendar
                aria-labelledby={labelId}
                autoFocus
                value={value}
                onChange={(day) => {
                  // Before the date changes, or React Aria says it in English.
                  // The button says it when it gets the focus back.
                  flushSync(close);
                  flushSync(() => onChange(day));
                  // React Aria waits a frame with it. A dialog around the field
                  // takes a focus that is lost half a second after it opened.
                  buttonRef.current?.focus();
                }}
              >
                <div className={styles.header}>
                  <Button
                    slot="previous"
                    // React Aria has no Indonesian name for it.
                    aria-label={intl.formatMessage(messages.previous)}
                    className={styles.month}
                  >
                    <ArrowLeftIcon aria-hidden className={styles.icon} />
                  </Button>
                  <Heading className={`lumio-text-label ${styles.title}`} />
                  <Button
                    slot="next"
                    aria-label={intl.formatMessage(messages.next)}
                    className={styles.month}
                  >
                    <ArrowRightIcon aria-hidden className={styles.icon} />
                  </Button>
                </div>
                <CalendarGrid weekdayStyle="short" className={styles.grid}>
                  {(day) => {
                    // `dateStyle: "full"` says "04", but the cell shows "4", and
                    // the name must hold the text that a person sees.
                    const date = formatDay(day, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    });
                    // React Aria would take today from the clock of the
                    // computer, and name it in English.
                    const isToday = day.toString() === todayInWib();
                    return (
                      <CalendarCell
                        date={day}
                        className={`lumio-text-body-m ${styles.day} ${isToday ? styles.today : ""}`}
                        render={(cellProps) => (
                          <div
                            {...cellProps}
                            aria-label={
                              isToday
                                ? intl.formatMessage(todayMessage, { date })
                                : date
                            }
                          />
                        )}
                      />
                    );
                  }}
                </CalendarGrid>
                <StartOnTodayInWib />
              </Calendar>
            )}
          </Dialog>
        </Popover>
      </DialogTrigger>
      {error ? (
        <div id={helperId} className={`lumio-text-body-m ${fieldStyles.error}`}>
          <WarningCircleIcon aria-hidden className={fieldStyles.errorIcon} />
          <span className={fieldStyles.errorText}>{error}</span>
        </div>
      ) : (
        description && (
          <div
            id={helperId}
            className={`lumio-text-body-m ${fieldStyles.helper}`}
          >
            {description}
          </div>
        )
      )}
    </div>
  );
}
