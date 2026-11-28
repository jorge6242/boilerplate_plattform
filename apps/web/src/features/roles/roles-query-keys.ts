import type { RoleStatus } from "./services/roles.service";
import { tenantQueryKeys } from "@/shared/query/tenant-query-keys";

export const rolesQueryKeys = {
  all: (tenantId: string | undefined) =>
    [...tenantQueryKeys.scope(tenantId), "roles"] as const,
  list: (tenantId: string | undefined, status: RoleStatus) =>
    [...rolesQueryKeys.all(tenantId), "list", status] as const,
  detail: (tenantId: string | undefined, roleId: string | undefined) =>
    [...rolesQueryKeys.all(tenantId), "detail", roleId] as const,
  permissions: (tenantId: string | undefined) =>
    [...rolesQueryKeys.all(tenantId), "permissions"] as const,
  options: (tenantId: string | undefined) =>
    [...rolesQueryKeys.all(tenantId), "options"] as const,
};
