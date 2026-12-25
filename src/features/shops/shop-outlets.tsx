import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { Badge } from "../../components/ui/badge/badge.tsx";
import type { PlatformTenantOutlet } from "../../lib/api/generated/model/index.valibot.ts";
import { Section } from "./section.tsx";
import sectionStyles from "./section.module.css";
import styles from "./shop-outlets.module.css";

const messages = defineMessages({
  title: { id: "shops.outlets.title", defaultMessage: "Outlet" },
  none: { id: "shops.outlets.none", defaultMessage: "Belum ada outlet." },
  archived: { id: "shops.outlets.archived", defaultMessage: "Diarsipkan" },
});

export function ShopOutlets({ outlets }: { outlets: PlatformTenantOutlet[] }) {
  const intl = useIntl();
  return (
    <Section title={intl.formatMessage(messages.title)}>
      {outlets.length === 0 ? (
        <p className={`lumio-text-body-m ${sectionStyles.empty}`}>
          <FormattedMessage {...messages.none} />
        </p>
      ) : (
        <ul
          className={`lumio-text-body-m ${sectionStyles.list} ${styles.outlets}`}
        >
          {outlets.map(({ id, name, isActive }) => (
            <li key={id} className={styles.outlet}>
              <span
                className={`${styles.name} ${isActive ? "" : styles.archived}`}
              >
                {name}
              </span>
              {!isActive && (
                <Badge tone="neutral">
                  <FormattedMessage {...messages.archived} />
                </Badge>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
