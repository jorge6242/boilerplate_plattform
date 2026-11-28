import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SidebarUserMenu } from "./sidebar-user-menu";

function renderMenu(isSigningOut = false) {
  const onSignOut = vi.fn();
  render(
    <SidebarUserMenu
      email="admin@example.com"
      role="admin"
      isSigningOut={isSigningOut}
      onSignOut={onSignOut}
    />,
  );
  return { onSignOut, trigger: screen.getByRole("button", { name: /admin@example.com/ }) };
}

describe("SidebarUserMenu", () => {
  it("keeps the sign-out option hidden until the user menu is opened", () => {
    const { trigger } = renderMenu();

    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: "Cerrar sesión" })).toBeVisible();
  });

  it("delegates sign out from the submenu", () => {
    const { onSignOut, trigger } = renderMenu();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "Cerrar sesión" }));

    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("disables sign out while it is pending", () => {
    const { trigger } = renderMenu(true);

    fireEvent.click(trigger);

    expect(screen.getByRole("menuitem", { name: "Cerrando sesión…" })).toBeDisabled();
  });
});
