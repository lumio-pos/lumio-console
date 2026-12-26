import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { defineMessages, useIntl } from "react-intl";
import { Select } from "../../components/ui/select/select.tsx";
import { formatDays } from "./log-dates.ts";
import { isLogPeriod, logPeriods, type LogDate } from "./log-search.ts";
import { PickDatesDialog } from "./pick-dates-dialog.tsx";

const messages = defineMessages({
  date: { id: "log.filter.date", defaultMessage: "Tanggal" },
  anyDate: { id: "log.filter.anyDate", defaultMessage: "Semua tanggal" },
  pick: { id: "log.filter.date.pick", defaultMessage: "Pilih tanggal" },
});
const periodNames = defineMessages({
  today: { id: "log.filter.date.today", defaultMessage: "Hari ini" },
  week: { id: "log.filter.date.week", defaultMessage: "7 hari terakhir" },
  month: { id: "log.filter.date.month", defaultMessage: "30 hari terakhir" },
});
const ANY = "all";
const PICK = "pick";

type DateFilterProps = {
  /** Left out while this filter filters nothing. */
  value?: LogDate;
  onChange: (value: LogDate | undefined) => void;
};

export function DateFilter({ value, onChange }: DateFilterProps) {
  const intl = useIntl();
  const [isPicking, setIsPicking] = useState(false);

  function choose(next: string) {
    if (next === PICK) setIsPicking(true);
    else onChange(next === ANY ? undefined : next);
  }

  return (
    <>
      <Select
        label={intl.formatMessage(messages.date)}
        icon={<CalendarBlankIcon />}
        options={[
          { value: ANY, name: intl.formatMessage(messages.anyDate) },
          ...logPeriods.map((period) => ({
            value: period,
            name: intl.formatMessage(periodNames[period]),
          })),
          ...(value === undefined || isLogPeriod(value)
            ? []
            : [{ value, name: formatDays(intl, value) }]),
          { value: PICK, name: intl.formatMessage(messages.pick) },
        ]}
        value={value ?? ANY}
        onChange={choose}
      />
      {isPicking && (
        <PickDatesDialog
          onPick={(first, last) => {
            setIsPicking(false);
            onChange(`${first}..${last}`);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </>
  );
}
