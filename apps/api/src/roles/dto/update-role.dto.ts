import type { UpdateRoleRequest } from '@platform/shared';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDefined,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ValidateIf,
} from 'class-validator';

export class UpdateRoleDto implements UpdateRoleRequest {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 80)
  name?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  permissionIds?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ValidateIf(
    (input: UpdateRoleDto) =>
      input.name === undefined &&
      input.permissionIds === undefined &&
      input.isActive === undefined,
  )
  @IsDefined({ message: 'At least one update field is required' })
  private readonly update?: never;
}
