import type {
  CreateRoleInput,
  PermissionItem as Permission,
  RolePatch,
  RoleStatus,
  RoleSummary,
} from "@platform/shared";

import { apiFetch } from "@/shared/api/api-fetch";

export type {
  CreateRoleInput,
  PermissionItem as Permission,
  RolePatch,
  RoleStatus,
  RoleSummary,
} from "@platform/shared";

export function listRoles(status: RoleStatus): Promise<RoleSummary[]> {
  return apiFetch<RoleSummary[]>(`/roles?status=${status}`);
}

export function getRole(id: string): Promise<RoleSummary> {
  return apiFetch<RoleSummary>(`/roles/${encodeURIComponent(id)}`);
}

export function listPermissions(): Promise<Permission[]> {
  return apiFetch<Permission[]>("/roles/permissions");
}

export function createRole(input: CreateRoleInput): Promise<RoleSummary> {
  return apiFetch<RoleSummary>("/roles", { method: "POST", body: input });
}

export function updateRole(id: string, input: RolePatch): Promise<RoleSummary> {
  return apiFetch<RoleSummary>(`/roles/${id}`, { method: "PATCH", body: input });
}
