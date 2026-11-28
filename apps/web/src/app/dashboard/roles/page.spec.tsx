import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import RolesPage from "./page";

vi.mock("@/features/roles/components/roles-management", () => ({
  RolesManagement: () => <div>roles-management</div>,
}));

describe("RolesPage", () => {
  it("only composes the roles management feature", () => {
    render(<RolesPage />);
    expect(screen.getByText("roles-management")).toBeVisible();
  });
});
