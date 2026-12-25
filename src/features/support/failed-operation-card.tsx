import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import type { PlatformFailedOperation } from "../../lib/api/generated/model/index.valibot.ts";
import styles from "./failed-operation-card.module.css";
import { describeFailureCode } from "./failure-code.ts";
import { formatMoment } from "./moment.ts";

type FailedOperationCardProps = {
  operation: PlatformFailedOperation;
  /** Which till it was, where a list has those of several. */
  hasTill?: boolean;
  action?: ReactNode;
};

/** The code, the time and what the code means. Never the content. */
export function FailedOperationCard({
  operation: { errorCode, failedAt, deviceName, outletName },
  hasTill = false,
  action,
}: FailedOperationCardProps) {
  const intl = useIntl();
  return (
    <li className={`lumio-text-body-m ${styles.card}`}>
      <div className={styles.text}>
        <p className={styles.title}>
          {[
            errorCode,
            formatMoment(intl, failedAt, { isShort: true }),
            ...(hasTill ? [outletName, deviceName] : []),
          ].join(" · ")}
        </p>
        <p className={styles.reason}>{describeFailureCode(intl, errorCode)}</p>
      </div>
      {action}
    </li>
  );
}
