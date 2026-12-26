import { ArrowLeftIcon } from "@phosphor-icons/react";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useBlocker } from "@tanstack/react-router";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { defineMessages, FormattedMessage, useIntl } from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { Button } from "../../../components/ui/button/button.tsx";
import { CodeField } from "../../../components/ui/code-field/code-field.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { completePlatformSetup } from "../../../lib/api/generated/endpoints.ts";
import type {
  PlatformSetup,
  PlatformSetupComplete,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { AuthLayout } from "../components/auth-layout.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { appCodeField } from "../validation.ts";
import { AuthenticatorKey } from "./authenticator-key.tsx";
import styles from "./setup.module.css";

const messages = defineMessages({
  documentTitle: {
    id: "auth.setup.authenticator.documentTitle",
    defaultMessage: "Hubungkan autentikator · Lumio Console",
  },
  title: {
    id: "auth.setup.authenticator.title",
    defaultMessage: "Hubungkan autentikator",
  },
  intro: {
    id: "auth.setup.authenticator.intro",
    defaultMessage:
      "Langkah 2 dari 2. Kode dari aplikasi ini diminta setiap kali kamu masuk.",
  },
  code: {
    id: "auth.setup.authenticator.code",
    defaultMessage: "2. Ketik kode 6 angka dari aplikasi",
  },
  refused: {
    id: "auth.setup.authenticator.refused",
    // The second part is for a link that was opened again, which makes the
    // secret on this page worthless.
    defaultMessage:
      "Kode salah. Ketik kode terbaru dari QR di atas. Masih ditolak? Buka lagi link aktivasimu, lalu pindai QR yang baru.",
  },
  submit: {
    id: "auth.setup.authenticator.submit",
    defaultMessage: "Aktifkan akun",
  },
  back: {
    id: "auth.setup.authenticator.back",
    defaultMessage: "Ubah kata sandi",
  },
});

type AuthenticatorStepProps = {
  account: PlatformSetup;
  credentials: Omit<PlatformSetupComplete, "code">;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  onAccountReady: (recoveryCodes: string[]) => void;
  onLinkRefused: () => void;
  onBack: () => void;
};

/** The second page of the set-up. Its one request sends all that was typed. */
export function AuthenticatorStep({
  account,
  credentials,
  failure,
  onFailure,
  onAccountReady,
  onLinkRefused,
  onBack,
}: AuthenticatorStepProps) {
  const intl = useIntl();
  const introId = useId();
  const refusalId = useId();
  const keyTitleId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  // Not isSubmitting of the form: that is also true while the code is only
  // checked.
  const [isSending, setIsSending] = useState(false);
  const isWaiting = Boolean(useWaitMinutes(failure));
  const isRefused = isError(failure, "E-700003");

  // Once the server has finished, only the answer on its way holds the recovery
  // codes.
  useBlocker({
    enableBeforeUnload: true,
    disabled: !isSending,
    shouldBlockFn: () => false,
  });

  const form = useForm({
    defaultValues: { code: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: v.object({ code: appCodeField(intl) }) },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value, formApi }) => {
      setIsSending(true);
      try {
        // Not through a mutation, whose cache would keep the recovery codes.
        const { result } = await completePlatformSetup({
          ...credentials,
          ...value,
        });
        onAccountReady(result.recoveryCodes);
      } catch (error) {
        if (isError(error, "E-700002")) return onLinkRefused();
        onFailure(error as Error);
        // The first page tells what is wrong with the password.
        if (isError(error, "E-110002")) return onBack();
        const isTooMany = isError(error, "E-100007");
        // The digits stay, and a new code is not marked as too short while the
        // person types it. After a wait the old code no longer works.
        formApi.reset(isTooMany ? undefined : value, {
          keepDefaultValues: true,
        });
        if (isTooMany || isError(error, "E-700003")) codeRef.current?.focus();
      } finally {
        setIsSending(false);
      }
    },
  });

  // On a small screen the code comes below the QR code, and the focus would
  // scroll past what the person has to do first. After AuthHeading has scrolled
  // to the top, and before it takes the focus because nothing has it.
  useLayoutEffect(() => {
    const input = codeRef.current;
    if (input && input.getBoundingClientRect().bottom <= window.innerHeight) {
      input.focus();
    }
  }, []);

  return (
    <AuthLayout isWide>
      <title>{intl.formatMessage(messages.documentTitle)}</title>
      <AuthHeading title={intl.formatMessage(messages.title)} introId={introId}>
        <FormattedMessage {...messages.intro} />
      </AuthHeading>
      <AuthCard>
        <AuthenticatorKey
          titleId={keyTitleId}
          email={account.email}
          secret={account.secret}
        />
        <form
          ref={formRef}
          // A script, for example of a password manager, can submit past onSubmit.
          // Outside a <dialog> this method sends what was typed nowhere.
          method="dialog"
          className={formStyles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (form.state.isSubmitting) return;
            onFailure(null);
            void form.handleSubmit();
          }}
        >
          <div className={styles.section}>
            <h2 className={styles.title}>
              <FormattedMessage {...messages.code} />
            </h2>
            {isRefused ? (
              <StatusBanner id={refusalId} tone="error">
                <FormattedMessage {...messages.refused} />
              </StatusBanner>
            ) : (
              <FailureBanner error={failure} />
            )}
            <form.Field name="code">
              {(field) => {
                const { onChange, ...props } = fieldProps(field);
                return (
                  <CodeField
                    ref={codeRef}
                    label={intl.formatMessage(messages.code)}
                    aria-describedby={
                      isRefused ? refusalId : `${introId} ${keyTitleId}`
                    }
                    isInvalid={isRefused}
                    isReadOnly={isSending}
                    onChange={(code) => {
                      onChange(code);
                      if (isRefused) onFailure(null);
                    }}
                    {...props}
                  />
                );
              }}
            </form.Field>
          </div>
          <Button
            type="submit"
            isFullWidth
            isPending={isSending}
            isDisabled={isWaiting}
          >
            <FormattedMessage {...messages.submit} />
          </Button>
        </form>
        <div className={formStyles.row}>
          <Button
            variant="ghost"
            size="small"
            icon={<ArrowLeftIcon />}
            isDisabled={isSending}
            onPress={() => {
              // Not a wait, which goes on whatever the person changes.
              if (!isWaiting) onFailure(null);
              onBack();
            }}
          >
            <FormattedMessage {...messages.back} />
          </Button>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
