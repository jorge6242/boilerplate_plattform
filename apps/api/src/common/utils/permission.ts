import type { PermissionKey } from '@platform/shared';

export type Permission = PermissionKey;

export function formatPermission(
  resource: string,
  action: string,
): Permission {
  return `${resource}:${action}`;
}
