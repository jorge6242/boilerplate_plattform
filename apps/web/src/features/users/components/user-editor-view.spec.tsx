import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";

import { useCreateUser, useUpdateUser, useUser, useUserRoleOptions } from "../hooks/use-users";
import { UserEditorView } from "./user-editor-view";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/features/auth/hooks/use-auth-session", () => ({ useAuthSession: vi.fn() }));
vi.mock("../hooks/use-users", () => ({
  useCreateUser: vi.fn(),
  useUpdateUser: vi.fn(),
  useUser: vi.fn(),
  useUserRoleOptions: vi.fn(),
}));

const roles = [{ id: "123e4567-e89b-12d3-a456-426614174000", name: "Operador" }];

describe("UserEditorView", () => {
  beforeEach(() => {
    push.mockReset();
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "admin-1",
        tenantId: "tenant-1",
        email: "admin@example.com",
        role: "admin",
        permissions: ["users:read", "users:write"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });
    vi.mocked(useUserRoleOptions).mockReturnValue({
      data: roles,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUserRoleOptions>);
    vi.mocked(useCreateUser).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useCreateUser>);
    vi.mocked(useUpdateUser).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUpdateUser>);
    vi.mocked(useUser).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUser>);
  });

  it("blocks access without users:write permission", () => {
    vi.mocked(useAuthSession).mockReturnValue({
      data: {
        id: "reader-1",
        tenantId: "tenant-1",
        email: "reader@example.com",
        role: "reader",
        permissions: ["users:read"],
      },
      error: null,
      isError: false,
      isPending: false,
      refetch: vi.fn(),
    });

    render(<UserEditorView mode="create" />);

    expect(screen.getByRole("alert")).toHaveTextContent("No tenés permiso para gestionar usuarios.");
  });

  it("creates a user in create mode and returns to the list route", async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockResolvedValue({});
    vi.mocked(useCreateUser).mockReturnValue({
      mutateAsync,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useCreateUser>);

    render(<UserEditorView mode="create" />);

    const breadcrumbs = screen.getByRole("navigation", { name: "Ruta de navegación" });
    expect(breadcrumbs).toContainElement(screen.getByRole("link", { name: "Inicio" }));
    expect(breadcrumbs).toContainElement(screen.getByRole("link", { name: "Usuarios" }));
    expect(screen.getByRole("heading", { name: "Nuevo usuario" })).toBeVisible();
    await user.type(screen.getByLabelText("Correo electrónico"), "nuevo@example.com");
    await user.type(screen.getByLabelText("Contraseña"), "very-secret-12");
    await user.selectOptions(screen.getByLabelText("Rol"), roles[0].id);
    await user.click(screen.getByRole("button", { name: "Crear usuario" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      email: "nuevo@example.com",
      password: "very-secret-12",
      roleId: roles[0].id,
    });
    expect(push).toHaveBeenCalledWith("/dashboard/users");
  });

  it("loads the target user in edit mode, saves changes, and returns to the list route", async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn().mockResolvedValue({});
    const secondRole = { id: "223e4567-e89b-12d3-a456-426614174000", name: "Admin" };
    vi.mocked(useUserRoleOptions).mockReturnValue({
      data: [roles[0], secondRole],
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUserRoleOptions>);
    vi.mocked(useUser).mockReturnValue({
      data: {
        id: "user-2",
        email: "ana@example.com",
        isActive: true,
        role: roles[0],
      },
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUser>);
    vi.mocked(useUpdateUser).mockReturnValue({
      mutateAsync,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUpdateUser>);

    render(<UserEditorView mode="edit" userId="user-2" />);

    expect(screen.getByRole("heading", { name: "Editar usuario" })).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Rol"), secondRole.id);
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "user-2",
      input: { roleId: secondRole.id, isActive: true },
    });
    expect(push).toHaveBeenCalledWith("/dashboard/users");
  });

  it("renders role-options error, edit loading/error states, mutation errors, and cancel navigation", async () => {
    const user = userEvent.setup();

    vi.mocked(useUserRoleOptions).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useUserRoleOptions>);
    const view = render(<UserEditorView mode="create" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos cargar los roles.");

    vi.mocked(useUserRoleOptions).mockReturnValue({
      data: roles,
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useUserRoleOptions>);
    vi.mocked(useUser).mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
    } as unknown as ReturnType<typeof useUser>);
    view.rerender(<UserEditorView mode="edit" userId="user-2" />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando usuario…");

    vi.mocked(useUser).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useUser>);
    view.rerender(<UserEditorView mode="edit" userId="user-2" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos cargar el usuario.");

    vi.mocked(useCreateUser).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
      isError: true,
    } as unknown as ReturnType<typeof useCreateUser>);
    view.rerender(<UserEditorView mode="create" />);
    expect(screen.getByRole("alert")).toHaveTextContent("No pudimos crear el usuario.");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(push).toHaveBeenCalledWith("/dashboard/users");
  });
});
