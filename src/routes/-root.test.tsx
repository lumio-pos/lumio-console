import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { expect, test } from "vitest";
import { createQueryClient } from "../lib/query-client.ts";
import { Providers } from "../providers.tsx";
import { createAppRouter } from "../router.tsx";

test("an unknown URL says so and leads back to the start page", async () => {
  const user = userEvent.setup();
  render(
    <Providers queryClient={createQueryClient()}>
      <RouterProvider
        router={createAppRouter()}
        history={createMemoryHistory({ initialEntries: ["/tidak-ada"] })}
      />
    </Providers>,
  );

  expect(
    await screen.findByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("link", { name: "Ke halaman utama" }));

  expect(
    await screen.findByRole("heading", { name: "Lumio Console" }),
  ).toBeInTheDocument();
});
