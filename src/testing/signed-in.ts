import { screen } from "@testing-library/react";

/** What the start page shows, and no page of a signed-out person. */
export function findStartPage() {
  return screen.findByRole("heading", { name: "Lumio Console" });
}
