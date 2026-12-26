import { defineMessage, defineMessages, useIntl } from "react-intl";
import { Toolbar } from "../../components/layout/toolbar.tsx";
import { Button } from "../../components/ui/button/button.tsx";
import { Select } from "../../components/ui/select/select.tsx";
import type { PlatformAuditActor } from "../../lib/api/generated/model/index.valibot.ts";
import { actionNames } from "./action-names.ts";
import { DateFilter } from "./date-filter.tsx";
import styles from "./log-filters.module.css";
import type { LogAction, LogSearch } from "./log-search.ts";

const messages = defineMessages({
  actor: { id: "log.filter.actor", defaultMessage: "Staf" },
  anyActor: { id: "log.filter.anyActor", defaultMessage: "Semua staf" },
  shop: { id: "log.filter.shop", defaultMessage: "Toko" },
  anyShop: { id: "log.filter.anyShop", defaultMessage: "Semua toko" },
  action: { id: "log.filter.action", defaultMessage: "Kegiatan" },
  anyAction: { id: "log.filter.anyAction", defaultMessage: "Semua kegiatan" },
  clear: { id: "log.filter.clear", defaultMessage: "Hapus filter" },
});
const removedMessage = defineMessage<{ name: string }>({
  id: "log.filter.removed",
  defaultMessage: "{name} (sudah dihapus)",
});
/** The value of the choice that filters nothing. */
const ANY = "all";

type LogFiltersProps = {
  search: LogSearch;
  actors: PlatformAuditActor[];
  shops: { id: string; name: string }[];
  actions: LogAction[];
  /** The chosen person and shop, for when the list of their names lacks them. */
  actorName?: string;
  shopName?: string;
  onChange: (change: LogSearch) => void;
  /** Left out while nothing is filtered. */
  onClear?: () => void;
};

export function LogFilters({
  search: { actorStaffId, tenantId, action, date },
  actors,
  shops,
  actions,
  actorName,
  shopName,
  onChange,
  onClear,
}: LogFiltersProps) {
  const intl = useIntl();
  return (
    <Toolbar>
      <FilterSelect
        className={styles.actor}
        label={intl.formatMessage(messages.actor)}
        anyName={intl.formatMessage(messages.anyActor)}
        options={actors.map(({ staffId, name, isRemoved }) => ({
          value: staffId,
          name: isRemoved ? intl.formatMessage(removedMessage, { name }) : name,
        }))}
        value={actorStaffId}
        otherName={actorName}
        onChange={(value) => onChange({ actorStaffId: value })}
      />
      <FilterSelect
        className={styles.shop}
        label={intl.formatMessage(messages.shop)}
        anyName={intl.formatMessage(messages.anyShop)}
        options={shops.map(({ id, name }) => ({ value: id, name }))}
        value={tenantId}
        otherName={shopName}
        onChange={(value) => onChange({ tenantId: value })}
      />
      <FilterSelect
        className={styles.action}
        label={intl.formatMessage(messages.action)}
        anyName={intl.formatMessage(messages.anyAction)}
        options={actions.map((value) => ({
          value,
          name: intl.formatMessage(actionNames[value]),
        }))}
        value={action}
        onChange={(value) =>
          onChange({ action: actions.find((offered) => offered === value) })
        }
      />
      <div className={styles.date}>
        <DateFilter
          value={date}
          onChange={(value) => onChange({ date: value })}
        />
      </div>
      {onClear && (
        <Button variant="ghost" size="small" onPress={onClear}>
          {intl.formatMessage(messages.clear)}
        </Button>
      )}
    </Toolbar>
  );
}

type FilterSelectProps = {
  className?: string;
  label: string;
  anyName: string;
  options: { value: string; name: string }[];
  /** Left out while this filter filters nothing. */
  value?: string;
  /** Stands for a value that the options lack. */
  otherName?: string;
  onChange: (value: string | undefined) => void;
};

function FilterSelect({
  className,
  label,
  anyName,
  options,
  value,
  otherName,
  onChange,
}: FilterSelectProps) {
  // The names are still on their way, or the address names what is not listed.
  const other =
    value !== undefined &&
    otherName !== undefined &&
    !options.some((option) => option.value === value)
      ? [{ value, name: otherName }]
      : [];
  return (
    <div className={className}>
      <Select
        label={label}
        options={[{ value: ANY, name: anyName }, ...options, ...other]}
        value={value ?? ANY}
        onChange={(next) => onChange(next === ANY ? undefined : next)}
      />
    </div>
  );
}
