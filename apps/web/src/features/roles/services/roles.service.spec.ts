import type {
  CreateRoleRequest,
  PermissionItem,
  RolePatch,
  RoleStatus,
  RoleSummary,
} from "@platform/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch } from "@/shared/api/api-fetch";

import {
  createRole,
  getRole,
  listPermissions,
  listRoles,
  updateRole,
} from "./roles.service";

vi.mock("@/shared/api/api-fetch", () => ({ apiFetch: vi.fn() }));

describe("roles service", () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it("lists roles using the selected status", async () => {
    const status: RoleStatus = "inactive";
    const roles: RoleSummary[] = [];
    vi.mocked(apiFetch).mockResolvedValue(roles);
    await listRoles(status);
    expect(apiFetch).toHaveBeenCalledWith("/roles?status=inactive");
  });

  it("loads the permission catalog", async () => {
    const catalog: PermissionItem[] = [];
    vi.mocked(apiFetch).mockResolvedValue(catalog);
    await listPermissions();
    expect(apiFetch).toHaveBeenCalledWith("/roles/permissions");
  });

  it("posts the create role contract", async () => {
    const input: CreateRoleRequest = {
      name: "Operaciones",
      permissionIds: ["123e4567-e89b-12d3-a456-426614174000"],
    };
    vi.mocked(apiFetch).mockResolvedValue({ id: "role-1" });
    await createRole(input);
    expect(apiFetch).toHaveBeenCalledWith("/roles", { method: "POST", body: input });
  });

  it("patches only editable role fields", async () => {
    const input: RolePatch = { isActive: false };
    vi.mocked(apiFetch).mockResolvedValue({ id: "role-1" });
    await updateRole("role-1", input);
    expect(apiFetch).toHaveBeenCalledWith("/roles/role-1", {
      method: "PATCH",
      body: input,
    });
  });

  it("fetches a single role by encoded id", async () => {
    vi.mocked(apiFetch).mockResolvedValue({ id: "role-1" });
    await getRole("role-1");
    expect(apiFetch).toHaveBeenCalledWith("/roles/role-1");
  });
});
