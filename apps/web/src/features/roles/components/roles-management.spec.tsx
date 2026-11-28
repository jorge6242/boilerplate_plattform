import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";

import { useRolesManagement } from "../hooks/use-roles-management";
import { RolesManagement } from "./roles-management";

vi.mock("@/features/auth/hooks/use-auth-session", () => ({ useAuthSession: vi.fn() }));
vi.mock("../hooks/use-roles-management", () => ({ useRolesManagement: vi.fn() }));

const management = {
  status: "all" as const,
  setStatus: vi.fn(),
  roles: { data: [], isPending: false, isError: false },
};

describe("RolesManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useRolesManagement).mockReturnValue(
      management as unknown as ReturnType<typeof useRolesManagement>,
    );
  });

  it("renders forbidden and disables queries without roles:read", () => {
    mockSession([]);
    render(<RolesManagement />);
    expect(useRolesManagement).toHaveBeenCalledWith({
      tenantId: "1",
      canRead: false,
    });
    expect(screen.getByRole("alert")).toHaveTextContent("No tenés permiso para ver roles");
  });

  it("renders only the list view and hides new-role link without roles:write", async () => {
    mockSession(["roles:read"]);
    render(<RolesManagement />);
    expect(screen.queryByRole("link", { name: "Nuevo rol" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Nombre")).not.toBeInTheDocument();
    await userEvent.setup().selectOptions(screen.getByLabelText("Estado"), "inactive");
    expect(management.setStatus).toHaveBeenCalledWith("inactive");
  });

  it("exposes the new-role route link only with roles:write", () => {
    mockSession(["roles:read", "roles:write"]);
    render(<RolesManagement />);
    expect(screen.getByRole("link", { name: "Nuevo rol" })).toHaveAttribute(
      "href",
      "/dashboard/roles/new",
    );
  });
});

function mockSession(permissions: string[]) {
  vi.mocked(useAuthSession).mockReturnValue({
    data: { id: "1", tenantId: "1", email: "x@y.com", role: "admin", permissions },
    error: null,
    isError: false,
    isPending: false,
    refetch: vi.fn(),
  });
}
