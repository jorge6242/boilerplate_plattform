import type { UserRoleOption } from "../services/users.service";

export function mergeUserRoleOptions(
  roles: readonly UserRoleOption[],
  currentRole?: UserRoleOption,
): UserRoleOption[] {
  if (!currentRole || roles.some((role) => role.id === currentRole.id)) {
    return [...roles];
  }
  return [currentRole, ...roles];
}
