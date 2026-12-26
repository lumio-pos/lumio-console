import { useState } from "react";
import { defineMessage, useIntl } from "react-intl";
import { isError } from "../../../lib/api/request.ts";
import { AuthLayout } from "../components/auth-layout.tsx";
import { useLeaveWhenSignedIn } from "../session.ts";
import { useSignInArrival } from "../sign-in-notice.ts";
import { CodeStep } from "./code-step.tsx";
import { CredentialsStep } from "./credentials-step.tsx";
import { EmailCodeStep } from "./email-code-step.tsx";
import { EmailStep } from "./email-step.tsx";
import type { Setback } from "./first-page.tsx";
import { useIgnoreSecondClick } from "./second-click.ts";

const documentTitle = defineMessage({
  id: "auth.signIn.documentTitle",
  defaultMessage: "Masuk · Lumio Console",
});

type Step =
  | { name: "email" | "email-code" | "credentials" }
  | { name: "code"; password: string | null };

/**
 * Two ways that end on the same page. With an email code the API checks each
 * step by itself. It checks a password only together with the last code, so that
 * no answer tells whether a password works.
 */
export function SignInPage() {
  const intl = useIntl();
  const { notice, isAfterIdleEnd } = useSignInArrival();
  // Whoever has just set up an account signs in with it, also in a browser
  // where somebody else is signed in.
  const isAccountNew = notice?.kind === "account-ready";
  // Neither the email nor the password may reach the URL, the history or web
  // storage.
  const [email, setEmail] = useState(notice?.email ?? "");
  const [step, setStep] = useState<Step>({
    name: isAccountNew ? "credentials" : "email",
  });
  const [setback, setSetback] = useState<Setback>();
  // Outlives each page, because a wait goes on while the person corrects the
  // email.
  const [failure, setFailure] = useState<Error | null>(null);
  // After a try only its answer opens the app. A session of somebody else in
  // this browser must not take the place of a refusal.
  const [hasTried, setHasTried] = useState(false);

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

  const firstPageNotice = setback ?? notice?.kind;
  const tryProps = {
    failure,
    onFailure: setFailure,
    onTry: () => setHasTried(true),
  };

  return (
    <AuthLayout>
      <title>{intl.formatMessage(documentTitle)}</title>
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
          onUsePassword={(typed) => {
            setEmail(typed);
            open({ name: "credentials" });
          }}
        />
      )}
      {step.name === "email-code" && (
        <EmailCodeStep
          email={email}
          {...tryProps}
          onConfirmed={({ hasAuthenticator }) =>
            hasAuthenticator
              ? open({ name: "code", password: null })
              : open({ name: "email" }, "no-authenticator")
          }
          onBack={() => open({ name: "email" })}
        />
      )}
      {step.name === "credentials" && (
        <CredentialsStep
          email={email}
          notice={firstPageNotice}
          onNext={(credentials) => {
            setEmail(credentials.email);
            open({ name: "code", password: credentials.password });
          }}
          onUseEmailCode={(typed) => {
            setEmail(typed);
            open({ name: "email" });
          }}
        />
      )}
      {step.name === "code" && (
        <CodeStep
          email={email}
          password={step.password}
          {...tryProps}
          onExpired={() => open({ name: "email" }, "expired")}
          onBack={() =>
            open({
              name: step.password === null ? "email" : "credentials",
            })
          }
        />
      )}
    </AuthLayout>
  );
}
