export type RoleStatus = 'active' | 'inactive' | 'all';

export type RoleSummary = {
  id: string;
  name: string;
  isActive: boolean;
  permissions: string[];
};

export type RoleListItem = RoleSummary;
export type CreatedRole = RoleSummary;

export type CreateRoleRequest = {
  name: string;
  permissionIds: string[];
};

export type CreateRoleInput = CreateRoleRequest;

export type UpdateRoleRequest = {
  name?: string;
  permissionIds?: string[];
  isActive?: boolean;
};

export type UpdateRoleInput = UpdateRoleRequest;
export type RolePatch = UpdateRoleRequest;

export type ListRolesQuery = {
  status: RoleStatus;
};
