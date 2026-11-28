import { SetMetadata } from '@nestjs/common';
import { formatPermission } from '../utils/permission';

export const PERMISSION_KEY = 'permission';

export const RequirePermission = (resource: string, action: string) =>
  SetMetadata(PERMISSION_KEY, formatPermission(resource, action));
