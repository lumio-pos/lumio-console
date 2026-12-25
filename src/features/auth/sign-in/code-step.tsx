import { ArrowLeftIcon } from "@phosphor-icons/react";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  defineMessage,
  defineMessages,
  FormattedMessage,
  useIntl,
} from "react-intl";
import * as v from "valibot";
import { FailureBanner } from "../../../components/failure-banner.tsx";
import { fieldProps } from "../../../components/form/field-props.ts";
import { focusFirstInvalidField } from "../../../components/form/focus-field.ts";
import { Button } from "../../../components/ui/button/button.tsx";
import { CodeField } from "../../../components/ui/code-field/code-field.tsx";
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import { createPlatformSession } from "../../../lib/api/generated/endpoints.ts";
import { isError } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthHeading } from "../components/auth-heading.tsx";
import { leaveSignIn, startSession } from "../session.ts";
import { appCodeField, recoveryCodeField } from "../validation.ts";
import type { Credentials } from "./credentials-step.tsx";
import styles from "./sign-in-page.module.css";

const messages = defineMessages({
  submit: { id: "auth.signIn.submit", defaultMessage: "Masuk" },
  // The API gives one answer for every cause, so the text has to fit them all.
  refused: {
    id: "auth.signIn.refused",
    defaultMessage: "Email, kata sandi, atau kode salah",
  },
  // The API locks an account for this long after five failures and does not say
  // so. The text stands after every refusal, so that it gives no lock away.
  stillRefused: {
    id: "auth.signIn.stillRefused",
    defaultMessage:
      "Masih gagal? Cek email dan kata sandi, atau tunggu 15 menit, lalu coba lagi.",
  },
  back: {
    id: "auth.signIn.back",
    defaultMessage: "Ubah email atau kata sandi",
  },
});
const appCodeIntro = defineMessage<{ email: string }>({
  id: "auth.signIn.appCode.intro",
  defaultMessage:
    "Buka aplikasi autentikator, lalu ketik kode terbaru untuk {email}.",
});
const appCodeMessages = defineMessages({
  title: {
    id: "auth.signIn.appCode.title",
    defaultMessage: "Ketik kode autentikator",
  },
  label: {
    id: "auth.signIn.appCode.label",
    defaultMessage: "Kode 6 angka dari aplikasi autentikator",
  },
  tryAgain: {
    id: "auth.signIn.appCode.tryAgain",
    defaultMessage: "Coba lagi dengan kode terbaru.",
  },
  question: {
    id: "auth.signIn.appCode.question",
    defaultMessage: "HP sudah ada?",
  },
  use: {
    id: "auth.signIn.appCode.use",
    defaultMessage: "Pakai kode autentikator",
  },
});
const recoveryCodeMessages = defineMessages({
  title: {
    id: "auth.signIn.recoveryCode.title",
    defaultMessage: "Ketik kode pemulihan",
  },
  intro: {
    id: "auth.signIn.recoveryCode.intro",
    defaultMessage: "Pakai salah satu kode yang kamu simpan saat aktivasi.",
  },
  label: {
    id: "auth.signIn.recoveryCode.label",
    defaultMessage: "Kode pemulihan",
  },
  description: {
    id: "auth.signIn.recoveryCode.description",
    defaultMessage: "Tiap kode hanya bisa dipakai sekali.",
  },
  tryAgain: {
    id: "auth.signIn.recoveryCode.tryAgain",
    defaultMessage: "Cek lagi, atau pakai kode lain.",
  },
  question: {
    id: "auth.signIn.recoveryCode.question",
    defaultMessage: "HP tidak ada?",
  },
  use: {
    id: "auth.signIn.recoveryCode.use",
    defaultMessage: "Pakai kode pemulihan",
  },
  newLink: {
    id: "auth.signIn.recoveryCode.newLink",
    defaultMessage: "Kode pemulihan habis? Minta Owner kirim link baru.",
  },
});

/**
 * The buttons of this page come up where "Lanjut" was, so the second click of a
 * double click lands on them. A key and a screen reader count as 0 clicks.
 */
function firstClickOnly(action: () => void) {
  return ({ detail }: { detail: number }) => {
    if (detail < 2) action();
  };
}

type CodeStepProps = {
  credentials: Credentials;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  onTry: () => void;
  onBack: () => void;
};

/** The second page of the sign-in. Its one request sends all that was typed. */
export function CodeStep({
  credentials,
  failure,
  onFailure,
  onTry,
  onBack,
}: CodeStepProps) {
  const intl = useIntl();
  const queryClient = useQueryClient();
  const router = useRouter();
  const introId = useId();
  const refusalId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [isRecoveryCode, setIsRecoveryCode] = useState(false);
  // Not isSubmitting of the form: that is also true while the code is only
  // checked.
  const [isSending, setIsSending] = useState(false);
  const isWaiting = Boolean(useWaitMinutes(failure));

  const form = useForm({
    defaultValues: { code: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: v.object({
        code: isRecoveryCode ? recoveryCodeField(intl) : appCodeField(intl),
      }),
    },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: async ({ value, formApi }) => {
      onTry();
      // Unlike in lumio-web not before the check: the field is empty after a
      // failure, and Enter in it must not take away what went wrong.
      onFailure(null);
      setIsSending(true);
      try {
        const { result } = await createPlatformSession({
          ...credentials,
          ...value,
        });
        startSession(queryClient, result);
        await leaveSignIn(router);
      } catch (error) {
        onFailure(error as Error);
        // A code of the app has run out by the next try, and the full field takes
        // no new digit. Only a refusal can use up a recovery code.
        const isRefusal = isError(error, "E-700001");
        if (!isRecoveryCode || isRefusal) formApi.reset();
        // The button had the focus, and a wait disables it.
        codeRef.current?.focus();
      } finally {
        setIsSending(false);
      }
    },
  });

  // That second click must not take the focus out of the code field or submit
  // the form either. It is the first that the mouse does here, and React Aria
  // hides it from bubbling.
  useEffect(() => {
    function ignoreSecondClick(event: MouseEvent) {
      if (event.detail > 1) event.preventDefault();
    }
    const options = { capture: true, once: true };
    window.addEventListener("mousedown", ignoreSecondClick, options);
    window.addEventListener("click", ignoreSecondClick, options);
    return () => {
      window.removeEventListener("mousedown", ignoreSecondClick, options);
      window.removeEventListener("click", ignoreSecondClick, options);
    };
  }, [isRecoveryCode]);

  // On a small screen the banner pushes the field, which has the focus already,
  // out of sight. Before the banner scrolls to itself, so that the banner wins
  // where the two do not fit.
  useLayoutEffect(() => {
    if (failure) codeRef.current?.scrollIntoView({ block: "nearest" });
  }, [failure]);

  // Not a wait, which goes on whatever the person changes.
  function forgetFailure() {
    if (!isWaiting) onFailure(null);
  }

  function swapCode() {
    forgetFailure();
    setIsRecoveryCode(!isRecoveryCode);
    form.reset();
  }

  function goBack() {
    forgetFailure();
    onBack();
  }

  const isRefused = isError(failure, "E-700001");
  const [shown, other] = isRecoveryCode
    ? [recoveryCodeMessages, appCodeMessages]
    : [appCodeMessages, recoveryCodeMessages];
  const codeProps = {
    ref: codeRef,
    label: intl.formatMessage(shown.label),
    // The focus skips the heading, so a screen reader reads its text here.
    autoFocus: true,
    "aria-describedby": isRefused ? refusalId : introId,
    isReadOnly: isSending,
  };

  return (
    <>
      <AuthHeading
        title={intl.formatMessage(shown.title)}
        introId={introId}
        banner={
          isRefused ? (
            <StatusBanner
              id={refusalId}
              tone="error"
              title={intl.formatMessage(messages.refused)}
            >
              <FormattedMessage {...shown.tryAgain} />{" "}
              <FormattedMessage {...messages.stillRefused} />
            </StatusBanner>
          ) : (
            <FailureBanner error={failure} />
          )
        }
      >
        {isRecoveryCode ? (
          <FormattedMessage {...recoveryCodeMessages.intro} />
        ) : (
          <FormattedMessage
            {...appCodeIntro}
            values={{ email: credentials.email }}
          />
        )}
      </AuthHeading>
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
          void form.handleSubmit();
        }}
      >
        <form.Field name="code">
          {(field) =>
            isRecoveryCode ? (
              <TextField
                description={intl.formatMessage(
                  recoveryCodeMessages.description,
                )}
                autoComplete="off"
                {...codeProps}
                {...fieldProps(field)}
              />
            ) : (
              <CodeField {...codeProps} {...fieldProps(field)} />
            )
          }
        </form.Field>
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
        <span className={`lumio-text-body-m ${formStyles.question}`}>
          <FormattedMessage {...other.question} />
        </span>
        <Button
          variant="ghost"
          size="small"
          isDisabled={isSending}
          onClick={firstClickOnly(swapCode)}
        >
          <FormattedMessage {...other.use} />
        </Button>
      </div>
      <div className={formStyles.row}>
        <Button
          variant="ghost"
          size="small"
          icon={<ArrowLeftIcon />}
          isDisabled={isSending}
          onClick={firstClickOnly(goBack)}
        >
          <FormattedMessage {...messages.back} />
        </Button>
      </div>
      {isRecoveryCode && (
        <p className={`lumio-text-caption ${styles.caption}`}>
          <FormattedMessage {...recoveryCodeMessages.newLink} />
        </p>
      )}
    </>
  );
}
