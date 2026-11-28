export type PermissionResource = 'users' | 'roles' | (string & {});

export type PermissionAction = 'read' | 'write' | (string & {});

export type PermissionKey = `${string}:${string}`;

export type PermissionItem = {
  id: string;
  resource: string;
  action: string;
  key: string;
};

export type PermissionCatalogItem = PermissionItem;
