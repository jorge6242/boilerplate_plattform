"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { rolesQueryKeys } from "../roles-query-keys";
import type { RolePatch } from "../schemas/role.schema";
import {
  createRole,
  getRole,
  listPermissions,
  listRoles,
  updateRole,
  type RoleStatus,
  type RoleSummary,
} from "../services/roles.service";

export function useRoles(
  tenantId: string | undefined,
  status: RoleStatus,
  enabled = true,
) {
  return useQuery({
    queryKey: rolesQueryKeys.list(tenantId, status),
    queryFn: () => listRoles(status),
    enabled: Boolean(tenantId) && enabled,
  });
}

export function useRole(
  tenantId: string | undefined,
  roleId: string | undefined,
  enabled = true,
) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: rolesQueryKeys.detail(tenantId, roleId),
    queryFn: () => getRole(roleId!),
    enabled: Boolean(tenantId) && Boolean(roleId) && enabled,
    placeholderData: () => findCachedRole(queryClient, tenantId, roleId),
  });
}

export function usePermissions(tenantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: rolesQueryKeys.permissions(tenantId),
    queryFn: listPermissions,
    enabled: Boolean(tenantId) && enabled,
  });
}

export function useCreateRole(tenantId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createRole,
    onSuccess: () => invalidateRoleResources(queryClient, tenantId),
  });
}

export function useUpdateRole(tenantId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RolePatch }) => updateRole(id, input),
    onSuccess: () => invalidateRoleResources(queryClient, tenantId),
  });
}

function invalidateRoleResources(queryClient: QueryClient, tenantId: string | undefined) {
  void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all(tenantId) });
  void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.options(tenantId) });
}

function findCachedRole(
  queryClient: QueryClient,
  tenantId: string | undefined,
  roleId: string | undefined,
): RoleSummary | undefined {
  if (!tenantId || !roleId) return undefined;
  const lists = queryClient.getQueriesData<RoleSummary[]>({
    queryKey: [...rolesQueryKeys.all(tenantId), "list"],
  });
  for (const [, items] of lists) {
    const match = items?.find((item) => item.id === roleId);
    if (match) return match;
  }
  return undefined;
}
