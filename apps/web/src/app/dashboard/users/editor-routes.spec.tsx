import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import EditUserPage from "./[id]/page";
import NewUserPage from "./new/page";

vi.mock("@/features/users/components/user-editor-view", () => ({
  UserEditorView: (props: { mode: string; userId?: string }) => (
    <div>{`editor:${props.mode}:${props.userId ?? "none"}`}</div>
  ),
}));

describe("users editor routes", () => {
  it("mounts UserEditorView in create mode on /dashboard/users/new", () => {
    render(<NewUserPage />);
    expect(screen.getByText("editor:create:none")).toBeVisible();
  });

  it("mounts UserEditorView in edit mode on /dashboard/users/[id]", async () => {
    const view = await EditUserPage({ params: Promise.resolve({ id: "user-99" }) });
    render(view);
    expect(screen.getByText("editor:edit:user-99")).toBeVisible();
  });
});
