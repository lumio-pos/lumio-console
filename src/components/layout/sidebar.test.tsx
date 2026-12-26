import { HouseIcon } from "@phosphor-icons/react";
import {
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { expect, test } from "vitest";
import { session } from "../../testing/session.ts";
import { Sidebar, type SidebarItem } from "./sidebar.tsx";

function item(name: string, canOpen: SidebarItem["canOpen"]): SidebarItem {
  return {
    // These pages do not exist, so the types refuse their address.
    to: `/${name}` as "/",
    icon: HouseIcon,
    name: { id: `test.${name}`, defaultMessage: name },
    canOpen,
  };
}

const items = [
  item("Toko", () => true),
  item("Log", ({ permissions }) => permissions.includes("audit.view")),
  item("Staf", ({ role }) => role.isOwner),
];

const owner = session();
const finance = session({
  role: { id: owner.role.id, name: "Finance", isOwner: false },
  permissions: ["invoices.view", "audit.view"],
});
const support = session({
  role: { id: owner.role.id, name: "Support", isOwner: false },
  permissions: [],
});

test.each([
  { signedIn: owner, shown: ["Toko", "Log", "Staf"] },
  { signedIn: finance, shown: ["Toko", "Log"] },
  { signedIn: support, shown: ["Toko"] },
])(
  "the menu of the role $signedIn.role.name shows $shown",
  ({ signedIn, shown }) => {
    const router = createRouter({ routeTree: createRootRoute() });
    render(
      <IntlProvider locale="id" defaultLocale="id">
        <RouterContextProvider router={router}>
          <Sidebar
            items={items}
            session={signedIn}
            isSigningOut={false}
            onSignOut={() => {}}
          />
        </RouterContextProvider>
      </IntlProvider>,
    );

    const menu = within(screen.getByRole("navigation"));
    expect(menu.getAllByRole("link").map((link) => link.textContent)).toEqual(
      shown,
    );
    expect(
      screen.getByRole("link", {
        name: `Rina ${signedIn.role.name} Buka passkey-mu`,
      }),
    ).toHaveAttribute("href", "/passkeys");
  },
);
