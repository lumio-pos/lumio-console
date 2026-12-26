import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { defineMessage, useIntl } from "react-intl";
import type {
  PlatformGoogleSignInConfirm,
  PlatformSignInStep,
} from "../../../lib/api/generated/model/index.valibot.ts";
import { isError } from "../../../lib/api/request.ts";
import { AuthLayout } from "../components/auth-layout.tsx";
import { useLeaveWhenSignedIn } from "../session.ts";
import { useSignInArrival } from "../sign-in-notice.ts";
import { CodeStep } from "./code-step.tsx";
import { EmailCodeStep } from "./email-code-step.tsx";
import { EmailStep } from "./email-step.tsx";
import { GoogleStep } from "./google-step.tsx";
import { googleSetback, useGoogleReturn } from "./google.ts";
import type { Setback } from "./notice-banner.tsx";
import { useIgnoreSecondClick } from "./second-click.ts";

const documentTitle = defineMessage({
  id: "auth.signIn.documentTitle",
  defaultMessage: "Masuk · Lumio Console",
});

const route = getRouteApi("/sign-in");

type Step =
  | { name: "email" | "email-code" | "code" }
  | { name: "google"; answer: PlatformGoogleSignInConfirm };

/**
 * The API checks the code from the email, or what Google gave, before it asks
 * for the code of the app.
 */
export function SignInPage() {
  const intl = useIntl();
  const isGoogleOn = route.useLoaderData();
  const googleReturn = useGoogleReturn();
  const hasGoogleAnswer = typeof googleReturn === "object";
  const { notice, isAfterIdleEnd } = useSignInArrival();
  // Whoever has just set up an account signs in with it, also in a browser
  // where somebody else is signed in.
  const isAccountNew = notice?.kind === "account-ready";
  // The email may not reach the URL, the history or web storage.
  const [email, setEmail] = useState(notice?.email ?? "");
  const [step, setStep] = useState<Step>(
    hasGoogleAnswer
      ? { name: "google", answer: googleReturn }
      : { name: "email" },
  );
  const [setback, setSetback] = useState<Setback | undefined>(
    googleReturn === "incomplete" ? "google-incomplete" : undefined,
  );
  // Outlives each page, because a wait goes on while the person corrects the
  // email.
  const [failure, setFailure] = useState<Error | null>(null);
  // After a try only its answer opens the app. A session of somebody else in
  // this browser must not take the place of a refusal.
  const [hasTried, setHasTried] = useState(hasGoogleAnswer);

  useLeaveWhenSignedIn({
    enabled: !isAccountNew && !hasTried,
    // After 30 minutes nobody may be there. If the session still lives, a read
    // would bring the data back.
    waitsForPerson: isAfterIdleEnd,
  });

  // Every `open` makes a new one.
  useIgnoreSecondClick(step);

  function open(next: Step, reason?: Setback) {
    setStep(next);
    setSetback(reason);
    setFailure((last) => (isError(last, "E-100007") ? last : null));
  }

  function openSecondStep({ hasAuthenticator }: PlatformSignInStep) {
    if (hasAuthenticator) {
      open({ name: "code" });
    } else {
      open({ name: "email" }, "no-authenticator");
    }
  }

  function showGoogleFailure(error: Error) {
    const reason = googleSetback(error);
    open({ name: "email" }, reason);
    if (!reason) setFailure(error);
  }

  const firstPageNotice = setback ?? notice?.kind;
  const tryProps = {
    failure,
    onFailure: setFailure,
    onTry: () => setHasTried(true),
  };

  const title = <title>{intl.formatMessage(documentTitle)}</title>;
  if (step.name === "google") {
    return (
      <>
        {title}
        <GoogleStep
          answer={step.answer}
          onConfirmed={openSecondStep}
          onFailure={showGoogleFailure}
        />
      </>
    );
  }
  return (
    <AuthLayout>
      {title}
      {step.name === "email" && (
        <EmailStep
          email={email}
          notice={firstPageNotice}
          failure={failure}
          onFailure={setFailure}
          onSent={(sentTo) => {
            setEmail(sentTo);
            open({ name: "email-code" });
          }}
          isGoogleOn={isGoogleOn}
          onTry={() => {
            setSetback(undefined);
            setFailure(null);
          }}
          onGoogleFailure={showGoogleFailure}
        />
      )}
      {step.name === "email-code" && (
        <EmailCodeStep
          email={email}
          {...tryProps}
          onConfirmed={openSecondStep}
          onBack={() => open({ name: "email" })}
        />
      )}
      {step.name === "code" && (
        <CodeStep
          email={email}
          {...tryProps}
          onExpired={() => open({ name: "email" }, "expired")}
          onBack={() => open({ name: "email" })}
        />
      )}
    </AuthLayout>
  );
}
