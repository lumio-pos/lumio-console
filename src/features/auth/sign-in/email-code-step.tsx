import { ArrowLeftIcon } from "@phosphor-icons/react";
import { revalidateLogic, useForm } from "@tanstack/react-form";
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
import { StatusBanner } from "../../../components/ui/status-banner/status-banner.tsx";
import { TextField } from "../../../components/ui/text-field/text-field.tsx";
import {
  confirmPlatformEmailSignIn,
  startPlatformEmailSignIn,
} from "../../../lib/api/generated/endpoints.ts";
import type { PlatformSignInStep } from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";
import { useWaitMinutes } from "../../../lib/use-wait-minutes.ts";
import formStyles from "../components/auth-form.module.css";
import { AuthCard } from "../components/auth-card.tsx";
import { AuthHeading } from "../components/auth-heading.tsx";
import { emailCodeField } from "../validation.ts";
import { QuestionRow } from "./question-row.tsx";
import { firstClickOnly } from "./second-click.ts";

// Nobody may learn here who works at Lumio, so no text depends on the address.
const introMessage = defineMessage<{ email: string }>({
  id: "auth.signIn.emailCode.intro",
  defaultMessage:
    "Kalau {email} terdaftar, kodenya kami kirim ke sana. Cek juga folder spam.",
});
const messages = defineMessages({
  title: {
    id: "auth.signIn.emailCode.title",
    defaultMessage: "Ketik kode dari email",
  },
  label: {
    id: "auth.signIn.emailCode.label",
    defaultMessage: "Kode dari email",
  },
  placeholder: {
    id: "auth.signIn.emailCode.placeholder",
    defaultMessage: "XXX-XXXX-XXX",
  },
  description: {
    id: "auth.signIn.emailCode.description",
    defaultMessage: "Kode berlaku 10 menit dan hanya bisa dipakai sekali.",
  },
  sentAgain: {
    id: "auth.signIn.emailCode.sentAgain",
    defaultMessage:
      "Kode baru dikirim kalau yang terakhir sudah lebih dari 5 menit. Kalau belum, pakai kode yang terakhir.",
  },
  refused: {
    id: "auth.signIn.emailCode.refused",
    defaultMessage: "Kode salah atau sudah tidak berlaku",
  },
  tryAgain: {
    id: "auth.signIn.emailCode.tryAgain",
    defaultMessage:
      "Cek lagi kode di email terbaru dan alamat emailmu, atau minta kode baru.",
  },
  next: { id: "auth.signIn.emailCode.next", defaultMessage: "Lanjut" },
  question: {
    id: "auth.signIn.emailCode.question",
    defaultMessage: "Email belum masuk?",
  },
  sendAgain: {
    id: "auth.signIn.emailCode.sendAgain",
    defaultMessage: "Kirim lagi",
  },
  back: { id: "auth.signIn.changeEmail", defaultMessage: "Ubah email" },
});

type EmailCodeStepProps = {
  email: string;
  failure: Error | null;
  onFailure: (failure: Error | null) => void;
  onTry: () => void;
  onConfirmed: (step: PlatformSignInStep) => void;
  onBack: () => void;
};

/** The second page of the sign-in. It starts no session. */
export function EmailCodeStep({
  email,
  failure,
  onFailure,
  onTry,
  onConfirmed,
  onBack,
}: EmailCodeStepProps) {
  const intl = useIntl();
  const introId = useId();
  const bannerId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState<"code" | "email" | null>(null);
  const [isSentAgain, setIsSentAgain] = useState(false);
  const isSending = sending !== null;
  const isWaiting = Boolean(useWaitMinutes(failure));
  const isRefused = isError(failure, "E-700001");

  /** One request at a time, and what the last one brought goes before it. */
  async function send(what: "code" | "email", call: () => Promise<void>) {
    onFailure(null);
    setIsSentAgain(false);
    setSending(what);
    try {
      await call();
    } catch (error) {
      onFailure(error as Error);
      // Only a refusal says that the code is of no use.
      if (isError(error, "E-700001")) form.reset();
    } finally {
      setSending(null);
    }
    // The button had the focus, and a wait disables it.
    codeRef.current?.focus();
  }

  const form = useForm({
    defaultValues: { code: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: v.object({ code: emailCodeField(intl) }) },
    onSubmitInvalid: ({ formApi }) =>
      focusFirstInvalidField(formRef.current, formApi),
    onSubmit: ({ value }) => {
      onTry();
      return send("code", async () => {
        const { result } = await confirmPlatformEmailSignIn({
          email,
          ...value,
        });
        onConfirmed(result);
      });
    },
  });

  function sendAgain() {
    if (isSending) return;
    void send("email", async () => {
      await startPlatformEmailSignIn({ email });
      setIsSentAgain(true);
    });
  }

  // On a small screen the banner pushes the field, which has the focus already,
  // out of sight. Before the banner scrolls to itself, so that the banner wins
  // where the two do not fit.
  useLayoutEffect(() => {
    if (failure || isSentAgain) {
      codeRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [failure, isSentAgain]);

  return (
    <>
      <AuthHeading title={intl.formatMessage(messages.title)} introId={introId}>
        <FormattedMessage {...introMessage} values={{ email }} />
      </AuthHeading>
      <AuthCard
        banner={
          isRefused ? (
            <StatusBanner
              id={bannerId}
              tone="error"
              title={intl.formatMessage(messages.refused)}
            >
              <FormattedMessage {...messages.tryAgain} />
            </StatusBanner>
          ) : isSentAgain ? (
            <StatusBanner id={bannerId} tone="neutral">
              <FormattedMessage {...messages.sentAgain} />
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
            if (isSending || form.state.isSubmitting) return;
            void form.handleSubmit();
          }}
        >
          <form.Field name="code">
            {(field) => (
              <TextField
                ref={codeRef}
                label={intl.formatMessage(messages.label)}
                placeholder={intl.formatMessage(messages.placeholder)}
                description={intl.formatMessage(messages.description)}
                autoComplete="one-time-code"
                // The focus skips the heading, so a screen reader reads its text
                // here.
                autoFocus
                aria-describedby={isRefused || isSentAgain ? bannerId : introId}
                isReadOnly={isSending}
                {...fieldProps(field)}
              />
            )}
          </form.Field>
          <Button
            type="submit"
            isFullWidth
            isPending={sending === "code"}
            isDisabled={isWaiting || sending === "email"}
          >
            <FormattedMessage {...messages.next} />
          </Button>
        </form>
        <QuestionRow question={messages.question}>
          <Button
            variant="ghost"
            size="small"
            isPending={sending === "email"}
            isDisabled={isWaiting || sending === "code"}
            onClick={firstClickOnly(sendAgain)}
          >
            <FormattedMessage {...messages.sendAgain} />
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
            <FormattedMessage {...messages.back} />
          </Button>
        </div>
      </AuthCard>
    </>
  );
}
