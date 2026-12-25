import { useState } from "react";
import { defineMessage, useIntl } from "react-intl";
import { AuthLayout } from "../components/auth-layout.tsx";
import { useLeaveWhenSignedIn } from "../session.ts";
import { useSignInNotice } from "../sign-in-notice.ts";
import { CodeStep } from "./code-step.tsx";
import { CredentialsStep } from "./credentials-step.tsx";

const documentTitle = defineMessage({
  id: "auth.signIn.documentTitle",
  defaultMessage: "Masuk · Lumio Console",
});

/**
 * Two pages and one request. The API checks the password only together with the
 * code, so that no answer tells whether a password works.
 */
export function SignInPage() {
  const intl = useIntl();
  const notice = useSignInNotice();
  // Neither may reach the URL, the history or web storage.
  const [{ email, password }, setCredentials] = useState({
    email: notice?.email ?? "",
    password: "",
  });
  // Outlives the page with the code, because a wait goes on while the person
  // corrects the email.
  const [failure, setFailure] = useState<Error | null>(null);
  // After a try only its answer opens the app. A session of somebody else in
  // this browser must not take the place of a refusal.
  const [hasTried, setHasTried] = useState(false);

  // Whoever has just set up an account signs in with it, also in a browser
  // where somebody else is signed in.
  const isAccountNew = notice?.kind === "account-ready";
  useLeaveWhenSignedIn({
    enabled: !isAccountNew && !hasTried,
    // After 30 minutes nobody may be there. If the session still lives, a read
    // would bring the data back.
    waitsForPerson: notice?.kind === "session-ended" && notice.isIdle,
  });

  return (
    <AuthLayout>
      <title>{intl.formatMessage(documentTitle)}</title>
      {password === "" ? (
        <CredentialsStep
          email={email}
          notice={notice}
          onNext={setCredentials}
        />
      ) : (
        <CodeStep
          credentials={{ email, password }}
          failure={failure}
          onFailure={setFailure}
          onTry={() => setHasTried(true)}
          onBack={() => setCredentials({ email, password: "" })}
        />
      )}
    </AuthLayout>
  );
}
