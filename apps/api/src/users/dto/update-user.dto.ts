import type { UpdateUserRequest } from '@platform/shared';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class UpdateUserDto implements UpdateUserRequest {
  @IsOptional()
  @IsUUID()
  roleId?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
