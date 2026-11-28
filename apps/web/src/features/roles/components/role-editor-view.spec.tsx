import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";

import { useCreateRole, usePermissions, useRole, useUpdateRole } from "../hooks/use-roles";
import { RoleEditorView } from "./role-editor-view";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/auth/hooks/use-auth-session", () => ({ useAuthSession: vi.fn() }));
vi.mock("../hooks/use-roles", () => ({
  useCreateRole: vi.fn(),
  usePermissions: vi.fn(),
  useRole: vi.fn(),
  useUpdateRole: vi.fn(),
}));

const catalog = [
  { id: "123e4567-e89b-12d3-a456-426614174000", resource: "users", action: "read", key: "users:read" },
];

describe("RoleEditorView", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "admin-1",
        tenantId: "tenant-1",
        email: "admin@example.com",
        role: "admin",
        permissions: ["roles:read", "roles:write"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    vi.mocked(usePermissions).mockReturnValue({
      data: catalog,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof usePermissions>);
    vi.mocked(useCreateRole).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useCreateRole>);
    vi.mocked(useUpdateRole).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUpdateRole>);
    vi.mocked(useRole).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useRole>);
  });

  it("blocks access without roles:read and roles:write permissions", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "reader-1",
        tenantId: "tenant-1",
        email: "reader@example.com",
        role: "reader",
        permissions: ["roles:read"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });

    render(<RoleEditorView mode="create" />);

    expect(screen.getByRole("alert")).toHaveTextContent("No tenés permiso para gestionar roles.");
  });

  it("creates a role with horizontal breadcrumbs and returns to the list route", async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockResolvedValue({});
    vi.mocked(useCreateRole).mockReturnValue({
      mutateAsync,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useCreateRole>);

    render(<RoleEditorView mode="create" />);

    const breadcrumbs = screen.getByRole("navigation", { name: "Ruta de navegación" });
    expect(breadcrumbs).toContainElement(screen.getByRole("link", { name: "Inicio" }));
    expect(breadcrumbs).toContainElement(screen.getByRole("link", { name: "Roles" }));
    expect(screen.getByRole("heading", { name: "Nuevo rol" })).toBeVisible();

    await user.type(screen.getByLabelText("Nombre"), "Operaciones");
    await user.click(screen.getByRole("checkbox", { name: "users:read" }));
    await user.click(screen.getByRole("button", { name: "Crear rol" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      name: "Operaciones",
      permissionIds: [catalog[0].id],
    });
    expect(push).toHaveBeenCalledWith("/dashboard/roles");
  });

  it("loads the target role in edit mode, saves changes, and returns to the list route", async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockResolvedValue({});
    vi.mocked(useRole).mockReturnValue({
      data: {
        id: "role-2",
        name: "Operaciones",
        isActive: true,
        permissions: ["users:read"],
      },
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useRole>);
    vi.mocked(useUpdateRole).mockReturnValue({
      mutateAsync,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUpdateRole>);

    render(<RoleEditorView mode="edit" roleId="role-2" />);

    expect(screen.getByRole("heading", { name: "Editar rol" })).toBeVisible();
    await user.clear(screen.getByLabelText("Nombre"));
    await user.type(screen.getByLabelText("Nombre"), "Supervisión");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "role-2",
      input: { name: "Supervisión", permissionIds: [catalog[0].id], isActive: true },
    });
    expect(push).toHaveBeenCalledWith("/dashboard/roles");
  });

  it("renders catalog error, edit loading/error states, mutation errors, and cancel navigation", async () => {
    const user = userEvent.setup();

    vi.mocked(usePermissions).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof usePermissions>);
    const view = render(<RoleEditorView mode="create" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos cargar el catálogo de permisos.");

    vi.mocked(usePermissions).mockReturnValue({
      data: catalog,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof usePermissions>);
    vi.mocked(useRole).mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    } as unknown as ReturnType<typeof useRole>);
    view.rerender(<RoleEditorView mode="edit" roleId="role-2" />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando rol…");

    vi.mocked(useRole).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useRole>);
    view.rerender(<RoleEditorView mode="edit" roleId="role-2" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos cargar el rol.");

    vi.mocked(useCreateRole).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useCreateRole>);
    view.rerender(<RoleEditorView mode="create" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos crear el rol.");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(push).toHaveBeenCalledWith("/dashboard/roles");
  });
});
