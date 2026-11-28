"use client";

import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { rolesQueryKeys } from "@/features/roles/roles-query-keys";

import {
  createUser,
  getUser,
  listUserRoleOptions,
  listUsers,
  updateUser,
  type UsersFilters,
  type UsersPage,
  type UserSummary,
} from "../services/users.service";
import type { UpdateUserPatch } from "../schemas/update-user.schema";
import { usersQueryKeys } from "../users-query-keys";

export function useUsers(
  tenantId: string | undefined,
  filters: UsersFilters,
  enabled = true,
) {
  return useQuery({
    queryKey: usersQueryKeys.list(tenantId, filters),
    queryFn: () => listUsers(filters),
    enabled: Boolean(tenantId) && enabled,
  });
}

export function useUser(
  tenantId: string | undefined,
  userId: string | undefined,
  enabled = true,
) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: usersQueryKeys.detail(tenantId, userId),
    queryFn: () => getUser(userId!),
    enabled: Boolean(tenantId) && Boolean(userId) && enabled,
    placeholderData: () => findCachedUser(queryClient, tenantId, userId),
  });
}

export function useUserRoleOptions(tenantId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: rolesQueryKeys.options(tenantId),
    queryFn: listUserRoleOptions,
    enabled: Boolean(tenantId) && enabled,
  });
}

export function useCreateUser(tenantId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createUser,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: usersQueryKeys.all(tenantId) }),
  });
}

export function useUpdateUser(tenantId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateUserPatch }) => updateUser(id, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: usersQueryKeys.all(tenantId) }),
  });
}

function findCachedUser(
  queryClient: QueryClient,
  tenantId: string | undefined,
  userId: string | undefined,
): UserSummary | undefined {
  if (!tenantId || !userId) return undefined;
  const pages = queryClient.getQueriesData<UsersPage>({
    queryKey: [...usersQueryKeys.all(tenantId), "list"],
  });
  for (const [, page] of pages) {
    const match = page?.items.find((item) => item.id === userId);
    if (match) return match;
  }
  return undefined;
}
