import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { UsersTable } from "./users-table";

describe("UsersTable", () => {
  it("renders a useful empty state", () => {
    render(<UsersTable users={[]} canWrite={false} />);
    expect(screen.getByText("No encontramos usuarios.")).toBeVisible();
  });

  it("renders safe user data without edit action when read-only", () => {
    render(
      <UsersTable
        canWrite={false}
        users={[
          {
            id: "user-1",
            email: "ana@example.com",
            isActive: true,
            role: { id: "role-1", name: "Administración" },
          },
        ]}
      />,
    );
    expect(screen.getByRole("table", { name: "Usuarios" })).toBeVisible();
    expect(screen.getByText("ana@example.com")).toBeVisible();
    expect(screen.getByText("Administración")).toBeVisible();
    expect(screen.getByText("Activo")).toBeVisible();
    expect(screen.queryByRole("link", { name: /editar/i })).not.toBeInTheDocument();
  });

  it("links to the dedicated edit screen only when writing is allowed", () => {
    render(
      <UsersTable
        canWrite
        users={[
          {
            id: "user-1",
            email: "ana@example.com",
            isActive: true,
            role: { id: "role-1", name: "Administración" },
          },
        ]}
      />,
    );

    expect(screen.getByRole("link", { name: "Editar ana@example.com" })).toHaveAttribute(
      "href",
      "/dashboard/users/user-1",
    );
  });
});
