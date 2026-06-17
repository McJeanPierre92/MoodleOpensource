import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { LtiService } from './lti.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentOrg } from '../common/decorators/current-org.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('LTI')
@ApiBearerAuth('access-token')
@Controller('lti-tools')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LtiController {
  constructor(private ltiService: LtiService) {}

  @Get()
  @RequirePermissions('lti.configure')
  @ApiOperation({ summary: 'Listar herramientas LTI' })
  @ApiResponse({ status: 200, description: 'Lista de herramientas LTI.' })
  list(@CurrentOrg() orgId: string) { return this.ltiService.listTools(orgId); }

  @Get(':id')
  @RequirePermissions('lti.configure')
  @ApiOperation({ summary: 'Obtener herramienta LTI por ID' })
  @ApiParam({ name: 'id', description: 'UUID de la herramienta' })
  @ApiResponse({ status: 200, description: 'Herramienta encontrada.' })
  findOne(@Param('id') id: string) { return this.ltiService.findById(id); }

  @Post()
  @RequirePermissions('lti.configure')
  @ApiOperation({ summary: 'Crear herramienta LTI' })
  @ApiResponse({ status: 201, description: 'Herramienta creada.' })
  create(@CurrentOrg() orgId: string, @Body() body: { name: string; launchUrl: string; consumerKey: string; consumerSecret: string; customParams?: Record<string, any> }) {
    return this.ltiService.create(orgId, body);
  }

  @Patch(':id')
  @RequirePermissions('lti.configure')
  @ApiOperation({ summary: 'Actualizar herramienta LTI' })
  @ApiParam({ name: 'id', description: 'UUID de la herramienta' })
  @ApiResponse({ status: 200, description: 'Herramienta actualizada.' })
  update(@Param('id') id: string, @Body() body: any) { return this.ltiService.update(id, body); }

  @Delete(':id')
  @RequirePermissions('lti.configure')
  @ApiOperation({ summary: 'Eliminar herramienta LTI' })
  @ApiParam({ name: 'id', description: 'UUID de la herramienta' })
  @ApiResponse({ status: 200, description: 'Herramienta eliminada.' })
  remove(@Param('id') id: string) { return this.ltiService.delete(id); }

  @Post(':id/launch')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Lanzar herramienta LTI' })
  @ApiParam({ name: 'id', description: 'UUID de la herramienta' })
  @ApiResponse({ status: 200, description: 'Datos de lanzamiento generados.' })
  launch(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser, @Body() body: { courseId: string; resourceLinkId?: string }) {
    return this.ltiService.buildLaunch(id, { userId: user.id, courseId: body.courseId, resourceLinkId: body.resourceLinkId });
  }
}
