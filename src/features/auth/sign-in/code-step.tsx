import { ArrowLeftIcon } from "@phosphor-icons/react";
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useId, useLayoutEffect, useRef, useState } from "react";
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
import { completePlatformSignIn } from "../../../lib/api/generated/endpoints.ts";
import { isError } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { findSessionOf, leaveSignIn, startSession } from "../session.ts";
import { appCodeField, recoveryCodeField } from "../validation.ts";
import { QuestionRow } from "./question-row.tsx";
import { firstClickOnly, useIgnoreSecondClick } from "./second-click.ts";
import styles from "./code-step.module.css";

const messages = defineMessages({
  submit: { id: "auth.signIn.submit", defaultMessage: "Masuk" },
  // The API locks an account for 15 minutes after five failures and does not
  // say so. This stands after every refusal, so that it gives no lock away.
  stillRefused: {
    id: "auth.signIn.secondStep.stillRefused",
    defaultMessage: "Masih gagal? Tunggu 15 menit, lalu coba lagi.",
  },
  back: { id: "auth.signIn.changeEmail", defaultMessage: "Ubah email" },
  backWithoutEmail: {
    id: "auth.signIn.secondStep.back",
    defaultMessage: "Kembali ke halaman masuk",
  },
});
const appCodeIntro = defineMessage<{ email: string }>({
  id: "auth.signIn.appCode.intro",
  defaultMessage:
    "Buka aplikasi autentikator, lalu ketik kode terbaru untuk {email}.",
});
const appCodeIntroWithoutEmail = defineMessage({
  id: "auth.signIn.appCode.introWithoutEmail",
  defaultMessage:
    "Buka aplikasi autentikator, lalu ketik kode terbaru untuk Lumio Console.",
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
  refused: {
    id: "auth.signIn.appCode.refused",
    defaultMessage: "Kode autentikator salah",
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
  refused: {
    id: "auth.signIn.recoveryCode.refused",
    defaultMessage: "Kode pemulihan salah",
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

type CodeStepProps = {
  /** Empty after Google, which tells only the API who it is. */
  email: string;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  onTry: () => void;
  /** The time after the first step is over. */
  onExpired: () => void;
  onBack: () => void;
};

/** The last page of the sign-in. Its answer starts the session. */
export function CodeStep({
  email,
  failure,
  onFailure,
  onTry,
  onExpired,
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
        const { result } = await completePlatformSignIn(value);
        startSession(queryClient, result);
        await leaveSignIn(router);
      } catch (error) {
        if (isError(error, "E-700026")) {
          // Without the email nobody knows whose session it is.
          const session = email && (await findSessionOf(queryClient, email));
          if (!session) return onExpired();
          startSession(queryClient, session);
          return await leaveSignIn(router);
        }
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

  useIgnoreSecondClick(isRecoveryCode);

  // On a small screen the banner pushes the field, which has the focus already,
  // out of sight. Before the banner scrolls to itself, so that the banner wins
  // where the two do not fit.
  useLayoutEffect(() => {
    if (failure) codeRef.current?.scrollIntoView({ block: "nearest" });
  }, [failure]);

  function swapCode() {
    // Not a wait, which goes on whatever the person changes.
    if (!isWaiting) onFailure(null);
    setIsRecoveryCode(!isRecoveryCode);
    form.reset();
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
      <AuthHeading title={intl.formatMessage(shown.title)} introId={introId}>
        {isRecoveryCode ? (
          <FormattedMessage {...recoveryCodeMessages.intro} />
        ) : !email ? (
          <FormattedMessage {...appCodeIntroWithoutEmail} />
        ) : (
          <FormattedMessage {...appCodeIntro} values={{ email }} />
        )}
      </AuthHeading>
      <AuthCard
        banner={
          isRefused ? (
            <StatusBanner
              id={refusalId}
              tone="error"
              title={intl.formatMessage(shown.refused)}
            >
              <FormattedMessage {...shown.tryAgain} />{" "}
              <FormattedMessage {...messages.stillRefused} />
            </StatusBanner>
          ) : (
            <FailureBanner error={failure} />
          )
        }
      >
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
        <QuestionRow question={other.question}>
          <Button
            variant="ghost"
            size="small"
            isDisabled={isSending}
            onClick={firstClickOnly(swapCode)}
          >
            <FormattedMessage {...other.use} />
          </Button>
        </QuestionRow>
        <div className={formStyles.row}>
          <Button
            variant="ghost"
            size="small"
            icon={<ArrowLeftIcon />}
            isDisabled={isSending}
            onClick={firstClickOnly(onBack)}
          >
            <FormattedMessage
              {...(email ? messages.back : messages.backWithoutEmail)}
            />
          </Button>
        </div>
        {isRecoveryCode && (
          <p className={`lumio-text-caption ${styles.caption}`}>
            <FormattedMessage {...recoveryCodeMessages.newLink} />
          </p>
        )}
      </AuthCard>
    </>
  );
}
