import type { SignInRequest } from '@platform/shared';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class SignInDto implements SignInRequest {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  password!: string;
}
