import type { ListRolesQuery, RoleStatus } from '@platform/shared';
import { IsIn } from 'class-validator';

export type { ListRolesQuery, RoleStatus } from '@platform/shared';

export const ROLE_STATUSES: readonly RoleStatus[] = [
  'active',
  'inactive',
  'all',
] as const;

export class ListRolesQueryDto implements ListRolesQuery {
  @IsIn(ROLE_STATUSES)
  status: RoleStatus = 'active';
}
