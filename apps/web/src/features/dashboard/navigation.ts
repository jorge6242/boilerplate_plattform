import type { PermissionKey } from "@platform/shared";

export type NavigationItem = {
  href: string;
  label: string;
  permission?: PermissionKey;
  exact?: boolean;
};

export const dashboardNavigation: readonly NavigationItem[] = [
  { href: "/dashboard", label: "Inicio", exact: true },
  { href: "/dashboard/users", label: "Usuarios", permission: "users:read" },
  { href: "/dashboard/roles", label: "Roles", permission: "roles:read" },
];

export function filterNavigation(
  items: readonly NavigationItem[],
  permissions: readonly string[],
): NavigationItem[] {
  return items.filter(({ permission }) => !permission || permissions.includes(permission));
}
