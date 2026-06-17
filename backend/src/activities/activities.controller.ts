import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { ActivitiesService } from './activities.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ActivityType } from '@prisma/client';

@ApiTags('Activities')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ActivitiesController {
  constructor(private activitiesService: ActivitiesService) {}

  @Get('sections/:sectionId/activities')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Listar actividades de una sección' })
  @ApiParam({ name: 'sectionId', description: 'UUID de la sección' })
  @ApiResponse({ status: 200, description: 'Lista de actividades.' })
  list(@Param('sectionId') sectionId: string) {
    return this.activitiesService.listBySection(sectionId);
  }

  @Get('activities/:id')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener actividad por ID' })
  @ApiParam({ name: 'id', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Actividad encontrada.' })
  findOne(@Param('id') id: string) {
    return this.activitiesService.findById(id);
  }

  @Post('courses/:courseId/activities')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear actividad en un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 201, description: 'Actividad creada.' })
  create(
    @Param('courseId') courseId: string,
    @Body() body: {
      sectionId: string;
      type: ActivityType;
      title: string;
      description?: string;
      availabilityFrom?: string;
      availabilityTo?: string;
      completionMode?: 'NONE' | 'MANUAL' | 'AUTOMATIC';
    },
  ) {
    return this.activitiesService.create({
      courseId,
      sectionId: body.sectionId,
      type: body.type,
      title: body.title,
      description: body.description,
      availabilityFrom: body.availabilityFrom ? new Date(body.availabilityFrom) : undefined,
      availabilityTo: body.availabilityTo ? new Date(body.availabilityTo) : undefined,
      completionMode: body.completionMode,
    });
  }

  @Patch('activities/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar actividad' })
  @ApiParam({ name: 'id', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Actividad actualizada.' })
  update(
    @Param('id') id: string,
    @Body() body: {
      title?: string;
      description?: string;
      isVisible?: boolean;
      availabilityFrom?: string | null;
      availabilityTo?: string | null;
      completionMode?: 'NONE' | 'MANUAL' | 'AUTOMATIC';
    },
  ) {
    return this.activitiesService.update(id, {
      ...body,
      availabilityFrom: body.availabilityFrom === null
        ? null
        : body.availabilityFrom
          ? new Date(body.availabilityFrom)
          : undefined,
      availabilityTo: body.availabilityTo === null
        ? null
        : body.availabilityTo
          ? new Date(body.availabilityTo)
          : undefined,
    });
  }

  @Delete('activities/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Eliminar actividad' })
  @ApiParam({ name: 'id', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Actividad eliminada.' })
  remove(@Param('id') id: string) {
    return this.activitiesService.remove(id);
  }

  @Post('sections/:sectionId/activities/reorder')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Reordenar actividades en una sección' })
  @ApiParam({ name: 'sectionId', description: 'UUID de la sección' })
  @ApiResponse({ status: 200, description: 'Actividades reordenadas.' })
  reorder(
    @Param('sectionId') sectionId: string,
    @Body() body: { orderedIds: string[] },
  ) {
    return this.activitiesService.reorder(sectionId, body.orderedIds);
  }

  @Post('activities/:id/complete')
  @ApiOperation({ summary: 'Marcar actividad como completada' })
  @ApiParam({ name: 'id', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Actividad marcada como completada.' })
  complete(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.activitiesService.markCompletion(id, user.id);
  }

  @Delete('activities/:id/complete')
  @ApiOperation({ summary: 'Desmarcar actividad como completada' })
  @ApiParam({ name: 'id', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Completitud desmarcada.' })
  uncomplete(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.activitiesService.unmarkCompletion(id, user.id);
  }
}
