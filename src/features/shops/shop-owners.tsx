import { VisuallyHidden } from "react-aria-components";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import { CopyButton } from "../../components/copy-button.tsx";
import type { PlatformTenantOwner } from "../../lib/api/generated/model/index.valibot.ts";
import { Section } from "./section.tsx";
import sectionStyles from "./section.module.css";
import styles from "./shop-owners.module.css";

const messages = defineMessages({
  title: { id: "shops.owners.title", defaultMessage: "Pemilik toko" },
  none: {
    id: "shops.owners.none",
    defaultMessage: "Tidak ada pemilik yang bisa dihubungi.",
  },
  copyEmail: { id: "shops.owners.copyEmail", defaultMessage: "Salin email" },
});

export function ShopOwners({ owners }: { owners: PlatformTenantOwner[] }) {
  const intl = useIntl();
  return (
    <Section title={intl.formatMessage(messages.title)}>
      {owners.length === 0 ? (
        <p className={`lumio-text-body-m ${sectionStyles.empty}`}>
          <FormattedMessage {...messages.none} />
        </p>
      ) : (
        <ul
          className={`lumio-text-body-m ${sectionStyles.list} ${styles.owners}`}
        >
          {owners.map(({ name, email }) => (
            <li key={email} className={styles.owner}>
              <div className={sectionStyles.lead}>
                <p>{name}</p>
                <p>{email}</p>
              </div>
              <CopyButton text={email}>
                <FormattedMessage {...messages.copyEmail} />
                {/* A shop can have several owners. */}
                <VisuallyHidden> {name}</VisuallyHidden>
              </CopyButton>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
