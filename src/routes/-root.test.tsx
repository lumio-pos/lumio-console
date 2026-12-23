import { screen } from "@testing-library/react";
import { http } from "msw";
import { expect, test } from "vitest";
import { apiServer, ok } from "../testing/api-server.ts";
import { renderApp } from "../testing/render-app.tsx";
import { session } from "../testing/session.ts";
import { findStartPage } from "../testing/signed-in.ts";

test("an address that cannot be decoded says so and leads to the start page", async () => {
  apiServer.use(
    http.get("/api/platform/auth/get-session", () => ok(session())),
  );
  const { user } = renderApp("/50%");

  await screen.findByRole("heading", { name: "Halaman tidak ditemukan" });
  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));

  expect(await findStartPage()).toBeInTheDocument();
});
