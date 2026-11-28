import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { UserSummary } from "../services/users.service";
import { UserForm } from "./user-form";

const roles = [
  { id: "123e4567-e89b-12d3-a456-426614174000", name: "Administración" },
  { id: "223e4567-e89b-12d3-a456-426614174000", name: "Operador" },
];

const existingUser: UserSummary = {
  id: "user-1",
  email: "ana@example.com",
  isActive: true,
  role: { id: roles[0].id, name: roles[0].name },
};

describe("UserForm", () => {
  describe("create mode", () => {
    it("validates required fields before submission", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn();
      render(
        <UserForm mode="create" roles={roles} isPending={false} onSubmit={onSubmit} onCancel={vi.fn()} />,
      );

      await user.click(screen.getByRole("button", { name: "Crear usuario" }));

      expect(await screen.findByText("Ingresá un correo válido")).toBeVisible();
      expect(screen.getByText("La contraseña debe tener al menos 12 caracteres")).toBeVisible();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("submits normalized credentials and delegates cancellation", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      const onCancel = vi.fn();
      render(
        <UserForm mode="create" roles={roles} isPending={false} onSubmit={onSubmit} onCancel={onCancel} />,
      );

      await user.type(screen.getByLabelText("Correo electrónico"), "NEW@Example.com");
      await user.type(screen.getByLabelText("Contraseña"), "very-secret-12");
      await user.selectOptions(screen.getByLabelText("Rol"), roles[1].id);
      await user.click(screen.getByRole("button", { name: "Crear usuario" }));

      expect(onSubmit).toHaveBeenCalledWith({
        email: "new@example.com",
        password: "very-secret-12",
        roleId: roles[1].id,
      });

      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(onCancel).toHaveBeenCalledOnce();
    });
  });

  describe("edit mode", () => {
    it("displays read-only email, preserves inactive current role in options, and disables unchanged save", () => {
      const userWithInactiveRole: UserSummary = {
        ...existingUser,
        role: { id: "323e4567-e89b-12d3-a456-426614174000", name: "Rol Histórico" },
      };
      render(
        <UserForm
          mode="edit"
          user={userWithInactiveRole}
          roles={roles}
          isPending={false}
          isSelf={false}
          onSubmit={vi.fn()}
          onCancel={vi.fn()}
        />,
      );

      expect(screen.getByText("ana@example.com")).toBeVisible();
      expect(screen.queryByLabelText("Contraseña")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Rol")).toHaveValue(userWithInactiveRole.role.id);
      expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeDisabled();
    });

    it("prevents self-deactivation while allowing role updates", async () => {
      const user = userEvent.setup();
      const onSubmit = vi.fn().mockResolvedValue(undefined);
      render(
        <UserForm
          mode="edit"
          user={existingUser}
          roles={roles}
          isPending={false}
          isSelf
          onSubmit={onSubmit}
          onCancel={vi.fn()}
        />,
      );

      expect(screen.getByLabelText("Usuario activo")).toBeDisabled();
      expect(screen.getByText("No podés desactivar tu propia cuenta.")).toBeVisible();

      await user.selectOptions(screen.getByLabelText("Rol"), roles[1].id);
      await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

      expect(onSubmit).toHaveBeenCalledWith({ roleId: roles[1].id, isActive: true });
    });
  });
});
