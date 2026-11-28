import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";

import { useUsersManagement } from "../hooks/use-users-management";
import { UsersManagement } from "./users-management";

vi.mock("@/features/auth/hooks/use-auth-session", () => ({ useAuthSession: vi.fn() }));
vi.mock("../hooks/use-users-management", () => ({ useUsersManagement: vi.fn() }));

const management = {
  filters: { page: 1, pageSize: 10, status: "all" as const, search: "" },
  users: {
    data: {
      items: [
        {
          id: "user-2",
          email: "edit@example.com",
          isActive: true,
          role: { id: "role-1", name: "Admin" },
        },
      ],
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    },
    isPending: false,
    isError: false,
  },
  setPage: vi.fn(),
  setSearch: vi.fn(),
  setStatus: vi.fn(),
};

describe("UsersManagement", () => {
  beforeEach(() =>
    vi
      .mocked(useUsersManagement)
      .mockReturnValue(management as unknown as ReturnType<typeof useUsersManagement>),
  );

  it("renders forbidden and disables domain queries without users:read", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: { id: "1", tenantId: "1", email: "x@y.com", role: "viewer", permissions: [] },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    render(<UsersManagement />);
    expect(useUsersManagement).toHaveBeenCalledWith({
      tenantId: "1",
      canRead: false,
    });
    expect(screen.getByRole("alert")).toHaveTextContent("No tenés permiso para ver usuarios");
  });

  it("renders only the list view and shows the new-user link only with users:write", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: { id: "1", tenantId: "1", email: "x@y.com", role: "reader", permissions: ["users:read"] },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    const view = render(<UsersManagement />);
    expect(screen.queryByRole("link", { name: "Nuevo usuario" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();

    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "1",
        tenantId: "1",
        email: "x@y.com",
        role: "admin",
        permissions: ["users:read", "users:write"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    view.rerender(<UsersManagement />);

    expect(screen.getByRole("link", { name: "Nuevo usuario" })).toHaveAttribute(
      "href",
      "/dashboard/users/new",
    );
    expect(screen.getByRole("link", { name: "Editar edit@example.com" })).toHaveAttribute(
      "href",
      "/dashboard/users/user-2",
    );
  });
});
