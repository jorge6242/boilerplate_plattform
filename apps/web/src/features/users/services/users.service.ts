import type {
  CreateUserInput,
  UpdateUserPatch,
  UserRoleOption,
  UsersFilters,
  UsersPage,
  UserSummary,
} from "@platform/shared";

import { apiFetch } from "@/shared/api/api-fetch";

export type {
  CreateUserInput,
  UpdateUserPatch,
  UserRoleOption,
  UsersFilters,
  UsersPage,
  UserStatus,
  UserSummary,
} from "@platform/shared";

export function listUsers(filters: UsersFilters): Promise<UsersPage> {
  const params = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
    status: filters.status,
  });

  if (filters.search.trim()) {
    params.set("search", filters.search.trim());
  }

  return apiFetch<UsersPage>(`/users?${params.toString()}`);
}

export function getUser(id: string): Promise<UserSummary> {
  return apiFetch<UserSummary>(`/users/${encodeURIComponent(id)}`);
}

export function createUser(input: CreateUserInput): Promise<UserSummary> {
  return apiFetch<UserSummary>("/users", { method: "POST", body: input });
}

export function updateUser(id: string, input: UpdateUserPatch): Promise<UserSummary> {
  return apiFetch<UserSummary>(`/users/${id}`, { method: "PATCH", body: input });
}

export function listUserRoleOptions(): Promise<UserRoleOption[]> {
  return apiFetch<UserRoleOption[]>("/users/role-options");
}
