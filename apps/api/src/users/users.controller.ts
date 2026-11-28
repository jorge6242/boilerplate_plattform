import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../auth/interfaces/authenticated-principal.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { type RoleOption, RolesService } from '../roles/roles.service';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  type CreatedUser,
  type ListedUser,
  type PaginatedUsers,
  type UpdatedUser,
  UsersService,
} from './users.service';

@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
  ) {}

  @RequirePermission('users', 'read')
  @Get()
  list(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: ListUsersQueryDto,
  ): Promise<PaginatedUsers> {
    return this.usersService.listForTenant(principal.tenantId, query);
  }

  @RequirePermission('users', 'write')
  @Get('role-options')
  listRoleOptions(
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<RoleOption[]> {
    return this.rolesService.findActiveOptionsForTenant(principal.tenantId);
  }

  @RequirePermission('users', 'read')
  @Get(':id')
  findOne(
    @Param('id', new ParseUUIDPipe()) userId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<ListedUser> {
    return this.usersService.findOneForTenant(principal.tenantId, userId);
  }

  @RequirePermission('users', 'write')
  @Post()
  create(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() input: CreateUserDto,
  ): Promise<CreatedUser> {
    return this.usersService.createForTenant(principal.tenantId, input);
  }

  @RequirePermission('users', 'write')
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) targetUserId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() input: UpdateUserDto,
  ): Promise<UpdatedUser> {
    return this.usersService.updateForTenant(
      principal.tenantId,
      principal.id,
      targetUserId,
      input,
    );
  }
}
