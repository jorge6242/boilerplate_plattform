"use client";

import { useState } from "react";

import type { RoleStatus } from "../services/roles.service";
import { useRoles } from "./use-roles";

type RolesListAccess = {
  tenantId: string | undefined;
  canRead: boolean;
};

export function useRolesManagement({ tenantId, canRead }: RolesListAccess) {
  const [status, setStatus] = useState<RoleStatus>("all");

  return {
    status,
    setStatus,
    roles: useRoles(tenantId, status, canRead),
  };
}
