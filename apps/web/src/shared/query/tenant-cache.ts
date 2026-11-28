import type { QueryClient } from "@tanstack/react-query";

import { tenantQueryKeys } from "./tenant-query-keys";

export function removeTenantScopedQueries(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: tenantQueryKeys.all });
}

export function clearIdentityCache(queryClient: QueryClient): void {
  queryClient.clear();
}

