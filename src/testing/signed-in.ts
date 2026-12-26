import { screen } from "@testing-library/react";
import { http } from "msw";
import { apiServer, ok } from "./api-server.ts";
import { renderApp } from "./render-app.tsx";
import { session, signInStep } from "./session.ts";

export type User = ReturnType<typeof renderApp>["user"];

/** Every page of the sign-in and the set-up opens with the focus in its field. */
export async function enter(user: User, text: string) {
  await user.paste(text);
  await user.keyboard("{Enter}");
}

export const button = (name: string | RegExp) =>
  screen.getByRole("button", { name });
export const email = () => screen.getByRole("textbox", { name: "Email" });
export const appCode = () =>
  screen.getByRole("textbox", {
    name: "Kode 6 angka dari aplikasi autentikator",
  });

/** The start page as a signed-in person sees it. No test needs a shop on it. */
export function findStartPage() {
  return screen.findByRole("heading", { name: "Belum ada toko" });
}

export function findSignInPage() {
  return screen.findByRole("heading", { name: "Masuk ke Console" });
}

export async function openSignInPage() {
  const app = renderApp("/sign-in");
  await findSignInPage();
  return app;
}

export function findEmailCodePage() {
  return screen.findByRole("heading", { name: "Ketik kode dari email" });
}

/** From the first page of the sign-in to the one that asks for the code of the app. */
export async function openCodePage(
  { user }: ReturnType<typeof renderApp>,
  address: string,
) {
  apiServer.use(
    http.post("/api/platform/auth/sign-in/email/start", () => ok(null)),
    http.post("/api/platform/auth/sign-in/email", () => ok(signInStep)),
  );
  await user.clear(email());
  await enter(user, address);
  await screen.findByRole("textbox", { name: "Kode dari email" });
  await enter(user, "7K2-M9QX-B4T");
  await screen.findByRole("textbox", { name: /^Kode 6 angka/ });
}

/** Signs in, and the API answers with `result`. */
export async function signIn(
  app: ReturnType<typeof renderApp>,
  result = session(),
) {
  apiServer.use(
    http.post("/api/platform/auth/sign-in/second-step", () => ok(result)),
  );
  await openCodePage(app, result.email);
  await enter(app.user, "482913");
}
