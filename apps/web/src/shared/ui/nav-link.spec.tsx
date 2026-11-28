import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NavLink } from "./nav-link";

const usePathname = vi.fn<() => string>();

vi.mock("next/navigation", () => ({ usePathname: () => usePathname() }));

describe("NavLink", () => {
  beforeEach(() => usePathname.mockReset());

  it("marks the current route and its children as active", () => {
    usePathname.mockReturnValue("/dashboard/users/123");
    render(<NavLink href="/dashboard/users">Usuarios</NavLink>);

    expect(screen.getByRole("link", { name: "Usuarios" })).toHaveAttribute("aria-current", "page");
  });

  it("only matches the exact route when exact is set", () => {
    usePathname.mockReturnValue("/dashboard/users");
    render(<NavLink href="/dashboard" exact>Inicio</NavLink>);

    expect(screen.getByRole("link", { name: "Inicio" })).not.toHaveAttribute("aria-current");
  });
});
