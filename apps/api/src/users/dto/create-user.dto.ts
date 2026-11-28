import type { CreateUserRequest } from '@platform/shared';
import { IsEmail, IsString, IsUUID, MinLength } from 'class-validator';

export class CreateUserDto implements CreateUserRequest {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(12)
  password!: string;

  @IsUUID()
  roleId!: string;
}
