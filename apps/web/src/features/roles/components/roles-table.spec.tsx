import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RolesTable } from "./roles-table";

const role = {
  id: "role-1",
  name: "Operaciones",
  isActive: true,
  permissions: ["users:read", "roles:read"],
};

describe("RolesTable", () => {
  it("renders an accessible empty state", () => {
    render(<RolesTable roles={[]} canWrite={false} />);
    expect(screen.getByText("No encontramos roles.")).toBeVisible();
  });

  it("renders safe role data without edit links for readers", () => {
    render(<RolesTable roles={[role]} canWrite={false} />);
    expect(screen.getByRole("table", { name: "Roles" })).toBeVisible();
    expect(screen.getByText("Operaciones")).toBeVisible();
    expect(screen.getByText("2 permisos")).toBeVisible();
    expect(screen.queryByRole("link", { name: /editar/i })).not.toBeInTheDocument();
  });

  it("renders an edit route link when writing is allowed", () => {
    render(<RolesTable roles={[role]} canWrite />);

    expect(screen.getByRole("link", { name: "Editar Operaciones" })).toHaveAttribute(
      "href",
      "/dashboard/roles/role-1",
    );
  });
});
