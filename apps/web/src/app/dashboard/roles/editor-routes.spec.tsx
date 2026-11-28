import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import EditRolePage from "./[id]/page";
import NewRolePage from "./new/page";

vi.mock("@/features/roles/components/role-editor-view", () => ({
  RoleEditorView: (props: { mode: string; roleId?: string }) => (
    <div>{`role-editor:${props.mode}:${props.roleId ?? "none"}`}</div>
  ),
}));

describe("roles editor routes", () => {
  it("composes the unified editor in create mode on /dashboard/roles/new", () => {
    render(<NewRolePage />);

    expect(screen.getByText("role-editor:create:none")).toBeVisible();
  });

  it("composes the unified editor in edit mode on /dashboard/roles/[id]", async () => {
    render(await EditRolePage({ params: Promise.resolve({ id: "role-42" }) }));

    expect(screen.getByText("role-editor:edit:role-42")).toBeVisible();
  });
});
