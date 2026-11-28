"use client";

import { useState } from "react";

import type { UserStatus, UsersFilters } from "../services/users.service";
import { useUsers } from "./use-users";

type UsersListAccess = {
  tenantId: string | undefined;
  canRead: boolean;
};

const INITIAL_FILTERS: UsersFilters = {
  page: 1,
  pageSize: 10,
  status: "all",
  search: "",
};

export function useUsersManagement({ tenantId, canRead }: UsersListAccess) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const users = useUsers(tenantId, filters, canRead);

  return {
    filters,
    users,
    setPage: (page: number) => setFilters((current) => ({ ...current, page })),
    setSearch: (search: string) =>
      setFilters((current) => ({ ...current, page: 1, search })),
    setStatus: (status: UserStatus) =>
      setFilters((current) => ({ ...current, page: 1, status })),
  };
}
