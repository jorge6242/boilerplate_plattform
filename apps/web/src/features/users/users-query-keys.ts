import type { UsersFilters } from "./services/users.service";
import { tenantQueryKeys } from "@/shared/query/tenant-query-keys";

export const usersQueryKeys = {
  all: (tenantId: string | undefined) =>
    [...tenantQueryKeys.scope(tenantId), "users"] as const,
  list: (tenantId: string | undefined, filters: UsersFilters) =>
    [...usersQueryKeys.all(tenantId), "list", filters] as const,
  detail: (tenantId: string | undefined, userId: string | undefined) =>
    [...usersQueryKeys.all(tenantId), "detail", userId] as const,
};
