import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { RbacService } from './rbac.service';
import { CurrentOrg } from '../common/decorators/current-org.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';

const createRoleSchema = z.object({ name: z.string().min(2).max(60), permissionIds: z.array(z.string().uuid()).optional() });
const updateRoleSchema = z.object({ name: z.string().min(2).max(60).optional(), permissionIds: z.array(z.string().uuid()).optional() });
const assignRoleSchema = z.object({ userId: z.string().uuid(), roleId: z.string().uuid() });

@ApiTags('RBAC')
@ApiBearerAuth('access-token')
@Controller('rbac')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RbacController {
  constructor(private rbacService: RbacService) {}

  @Get('permissions')
  @RequirePermissions('user.read')
  @ApiOperation({ summary: 'Listar permisos disponibles' })
  @ApiResponse({ status: 200, description: 'Lista de permisos.' })
  listPermissions(@CurrentOrg() orgId: string) { return this.rbacService.listPermissions(orgId); }

  @Get('roles')
  @RequirePermissions('user.read')
  @ApiOperation({ summary: 'Listar roles' })
  @ApiResponse({ status: 200, description: 'Lista de roles.' })
  listRoles(@CurrentOrg() orgId: string) { return this.rbacService.listRoles(orgId); }

  @Get('roles/:id')
  @RequirePermissions('user.read')
  @ApiOperation({ summary: 'Obtener rol por ID' })
  @ApiParam({ name: 'id', description: 'UUID del rol' })
  @ApiResponse({ status: 200, description: 'Rol encontrado.' })
  getRole(@Param('id') id: string) { return this.rbacService.getRole(id); }

  @Post('roles')
  @RequirePermissions('user.manage_roles')
  @ApiOperation({ summary: 'Crear rol' })
  @ApiResponse({ status: 201, description: 'Rol creado.' })
  createRole(@CurrentOrg() orgId: string, @Body(new ZodValidationPipe(createRoleSchema)) body: z.infer<typeof createRoleSchema>) { return this.rbacService.createRole(orgId, body.name, body.permissionIds); }

  @Patch('roles/:id')
  @RequirePermissions('user.manage_roles')
  @ApiOperation({ summary: 'Actualizar rol' })
  @ApiParam({ name: 'id', description: 'UUID del rol' })
  @ApiResponse({ status: 200, description: 'Rol actualizado.' })
  updateRole(@Param('id') id: string, @Body(new ZodValidationPipe(updateRoleSchema)) body: z.infer<typeof updateRoleSchema>) { return this.rbacService.updateRole(id, body.name, body.permissionIds); }

  @Delete('roles/:id')
  @RequirePermissions('user.manage_roles')
  @ApiOperation({ summary: 'Eliminar rol' })
  @ApiParam({ name: 'id', description: 'UUID del rol' })
  @ApiResponse({ status: 200, description: 'Rol eliminado.' })
  deleteRole(@Param('id') id: string) { return this.rbacService.deleteRole(id); }

  @Post('users/assign-role')
  @RequirePermissions('user.manage_roles')
  @ApiOperation({ summary: 'Asignar rol a usuario' })
  @ApiResponse({ status: 200, description: 'Rol asignado.' })
  assignRole(@Body(new ZodValidationPipe(assignRoleSchema)) body: z.infer<typeof assignRoleSchema>) { return this.rbacService.assignRoleToUser(body.userId, body.roleId); }

  @Delete('users/:userId/roles/:roleId')
  @RequirePermissions('user.manage_roles')
  @ApiOperation({ summary: 'Remover rol de usuario' })
  @ApiParam({ name: 'userId', description: 'UUID del usuario' })
  @ApiParam({ name: 'roleId', description: 'UUID del rol' })
  @ApiResponse({ status: 200, description: 'Rol removido.' })
  removeRole(@Param('userId') userId: string, @Param('roleId') roleId: string) { return this.rbacService.removeRoleFromUser(userId, roleId); }
}
