import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PermissionSelector } from "./permission-selector";

const permissions = [
  { id: "1", resource: "users", action: "read", key: "users:read" },
  { id: "2", resource: "roles", action: "write", key: "roles:write" },
  { id: "3", resource: "users", action: "write", key: "users:write" },
];

describe("PermissionSelector", () => {
  it("groups permissions by resource with accessible checkboxes", async () => {
    const onChange = vi.fn();
    render(
      <PermissionSelector
        permissions={permissions}
        selectedIds={["1"]}
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("group", { name: "users" })).toBeVisible();
    expect(screen.getByRole("group", { name: "roles" })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "users:read" })).toBeChecked();
    await userEvent.setup().click(screen.getByRole("checkbox", { name: "users:write" }));
    expect(onChange).toHaveBeenCalledWith(["1", "3"]);
  });

  it("removes a permission when unchecked", async () => {
    const onChange = vi.fn();
    render(<PermissionSelector permissions={permissions} selectedIds={["1"]} onChange={onChange} />);
    await userEvent.setup().click(screen.getByRole("checkbox", { name: "users:read" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
