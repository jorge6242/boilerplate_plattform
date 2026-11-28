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
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { ListRolesQueryDto } from './dto/list-roles-query.dto';
import {
  type CreatedRole,
  type PermissionCatalogItem,
  type RoleListItem,
  RolesService,
} from './roles.service';

@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @RequirePermission('roles', 'write')
  @Post()
  create(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() input: CreateRoleDto,
  ): Promise<CreatedRole> {
    return this.rolesService.createForTenant(principal.tenantId, input);
  }

  @RequirePermission('roles', 'write')
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) roleId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() input: UpdateRoleDto,
  ): Promise<CreatedRole> {
    return this.rolesService.updateForTenant(
      principal.tenantId,
      roleId,
      input,
    );
  }

  @RequirePermission('roles', 'read')
  @Get('permissions')
  findAllPermissions(): Promise<PermissionCatalogItem[]> {
    return this.rolesService.findAllPermissions();
  }

  @RequirePermission('roles', 'read')
  @Get(':id')
  findOne(
    @Param('id', new ParseUUIDPipe()) roleId: string,
    @CurrentUser() principal: AuthenticatedPrincipal,
  ): Promise<RoleListItem> {
    return this.rolesService.findOneForTenant(principal.tenantId, roleId);
  }

  @RequirePermission('roles', 'read')
  @Get()
  findAll(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Query() query: ListRolesQueryDto,
  ): Promise<RoleListItem[]> {
    return this.rolesService.listForTenant(principal.tenantId, query);
  }
}
