import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ResourcesService } from './resources.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('Resources')
@ApiBearerAuth('access-token')
@Controller('activities/:activityId/resource')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ResourcesController {
  constructor(private resourcesService: ResourcesService) {}

  @Get()
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener el recurso de una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Recurso encontrado.' })
  findOne(@Param('activityId') activityId: string) {
    return this.resourcesService.findByActivityId(activityId);
  }

  @Patch()
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar recurso' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Recurso actualizado.' })
  update(
    @Param('activityId') activityId: string,
    @Body() body: { content?: string; fileId?: string; displayMode?: string },
  ) {
    return this.resourcesService.update(activityId, body);
  }

  @Post('attach-file')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Adjuntar archivo al recurso' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Archivo adjuntado.' })
  attachFile(
    @Param('activityId') activityId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { fileId: string },
  ) {
    return this.resourcesService.uploadFile(activityId, body.fileId, user.id);
  }
}
