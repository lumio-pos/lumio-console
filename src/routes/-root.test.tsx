import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderApp } from "../testing/render-app.tsx";

test("an unknown URL says so and leads back to the start page", async () => {
  const { user } = renderApp("/tidak-ada");

  expect(
    await screen.findByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));

  expect(
    await screen.findByRole("heading", { name: "Lumio Console" }),
  ).toBeInTheDocument();
});
