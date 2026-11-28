export type UserStatus = 'active' | 'inactive' | 'all';

export type RoleOption = {
  id: string;
  name: string;
};

export type UserRoleOption = RoleOption;
export type UserRoleSummary = RoleOption;

export type UserSummary = {
  id: string;
  email: string;
  isActive: boolean;
  role: UserRoleSummary;
};

export type ListedUser = UserSummary;
export type CreatedUser = UserSummary;
export type UpdatedUser = UserSummary;

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PaginatedUsers = {
  items: UserSummary[];
  pagination: PaginationMeta;
};

export type UsersPage = PaginatedUsers;

export type CreateUserRequest = {
  email: string;
  password: string;
  roleId: string;
};

export type CreateUserInput = CreateUserRequest;

export type UpdateUserRequest = {
  roleId?: string;
  isActive?: boolean;
};

export type UpdateUserPatch = UpdateUserRequest;

export type ListUsersQuery = {
  page: number;
  pageSize: number;
  status: UserStatus;
  search?: string;
};

export type UsersFilters = {
  page: number;
  pageSize: number;
  status: UserStatus;
  search: string;
};
