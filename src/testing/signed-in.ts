import { screen } from "@testing-library/react";
import { http } from "msw";
import { apiServer, ok } from "./api-server.ts";
import type { renderApp } from "./render-app.tsx";
import { session } from "./session.ts";

/** The start page as a signed-in person sees it. No test needs a shop on it. */
export function findStartPage() {
  return screen.findByRole("heading", { name: "Belum ada toko" });
}

export function findSignInPage() {
  return screen.findByRole("heading", { name: "Masuk ke Console" });
}

/** Signs in with a password, and the API answers with `result`. */
export async function signIn(
  { user }: ReturnType<typeof renderApp>,
  result = session(),
) {
  apiServer.use(http.post("/api/platform/auth/sign-in", () => ok(result)));
  await user.type(screen.getByRole("textbox", { name: "Email" }), result.email);
  await user.click(screen.getByRole("button", { name: "Pakai kata sandi" }));
  await user.type(screen.getByLabelText("Kata sandi"), "teh-manis-sore");
  await user.keyboard("{Enter}");
  await user.type(screen.getByRole("textbox", { name: /^Kode/ }), "482913");
  await user.keyboard("{Enter}");
}
