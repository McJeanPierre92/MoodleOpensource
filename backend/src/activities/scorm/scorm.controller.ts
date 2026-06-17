import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ScormService } from './scorm.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ScormStatus } from '@prisma/client';

@ApiTags('SCORM')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ScormController {
  constructor(private scormService: ScormService) {}

  @Get('activities/:activityId/scorm')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener configuración SCORM de una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'SCORM encontrado.' })
  findByActivity(@Param('activityId') activityId: string) {
    return this.scormService.findByActivityId(activityId);
  }

  @Post('activities/:activityId/scorm/upload')
  @RequirePermissions('scorm.upload')
  @ApiOperation({ summary: 'Subir paquete SCORM a una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 201, description: 'SCORM subido.' })
  upload(
    @Param('activityId') activityId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { fileName: string; mimeType: string; sizeBytes: number; version?: string },
  ) {
    return this.scormService.upload(activityId, user.id, body);
  }

  @Get('scorm/:activityId/launch/:scoId')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Lanzar SCO de SCORM' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiParam({ name: 'scoId', description: 'UUID del SCO' })
  @ApiResponse({ status: 200, description: 'Datos de lanzamiento.' })
  launch(
    @Param('activityId') activityId: string,
    @Param('scoId') scoId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.scormService.launchSco(activityId, scoId, user.id);
  }

  @Post('scorm/:activityId/tracking/:scoId')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Guardar progreso de tracking SCORM' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiParam({ name: 'scoId', description: 'UUID del SCO' })
  @ApiResponse({ status: 200, description: 'Tracking guardado.' })
  saveTracking(
    @Param('activityId') activityId: string,
    @Param('scoId') scoId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { completionStatus?: ScormStatus; scoreRaw?: number; scoreMin?: number; scoreMax?: number; totalTimeSec?: number; suspendData?: string },
  ) {
    return this.scormService.saveTracking(scoId, user.id, body);
  }

  @Get('scorm/:activityId/tracking/:scoId')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener tracking SCORM' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiParam({ name: 'scoId', description: 'UUID del SCO' })
  @ApiResponse({ status: 200, description: 'Datos de tracking.' })
  getTracking(
    @Param('activityId') activityId: string,
    @Param('scoId') scoId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.scormService.getTracking(scoId, user.id);
  }
}
