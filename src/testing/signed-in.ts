import { screen } from "@testing-library/react";

/** The heading of the start page, which only a signed-in person sees. */
export function findStartPage() {
  return screen.findByRole("heading", { name: /^Halo, / });
}
