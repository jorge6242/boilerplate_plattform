import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Permission, RoleSummary } from "../services/roles.service";
import { RoleForm } from "./role-form";

const permission: Permission = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  resource: "users",
  action: "read",
  key: "users:read",
};
const role: RoleSummary = {
  id: "role-1",
  name: "Operaciones",
  isActive: true,
  permissions: ["users:read"],
};

describe("RoleForm", () => {
  it("validates create input, supports cancellation, and does not expose activation", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <RoleForm
        mode="create"
        permissions={[permission]}
        isPending={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
    expect(screen.queryByRole("checkbox", { name: "Rol activo" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Crear rol" }));
    expect(await screen.findByText("El nombre debe tener al menos 2 caracteres")).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("submits create values and resets after success", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <RoleForm
        mode="create"
        permissions={[permission]}
        isPending={false}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );
    await user.type(screen.getByLabelText("Nombre"), "Operaciones");
    await user.click(screen.getByRole("checkbox", { name: "users:read" }));
    await user.click(screen.getByRole("button", { name: "Crear rol" }));
    expect(onSubmit).toHaveBeenCalledWith({ name: "Operaciones", permissionIds: [permission.id] });
    await waitFor(() => expect(screen.getByLabelText("Nombre")).toHaveValue(""));
  });

  it("resets edit state when the selected role changes", async () => {
    const { rerender } = render(
      <RoleForm mode="edit" role={role} permissions={[permission]} isPending={false} onSubmit={vi.fn()} onCancel={vi.fn()} />,
    );
    expect(screen.getByLabelText("Nombre")).toHaveValue("Operaciones");
    rerender(
      <RoleForm
        mode="edit"
        role={{ ...role, id: "role-2", name: "Auditoría", isActive: false, permissions: [] }}
        permissions={[permission]}
        isPending={false}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByLabelText("Nombre")).toHaveValue("Auditoría"));
    expect(screen.getByRole("checkbox", { name: "Rol activo" })).not.toBeChecked();
  });

  it("keeps edit submission disabled until the form is dirty", async () => {
    const user = userEvent.setup();
    render(<RoleForm mode="edit" role={role} permissions={[permission]} isPending={false} onSubmit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    await user.type(screen.getByLabelText("Nombre"), " 2");
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeEnabled();
  });
});
