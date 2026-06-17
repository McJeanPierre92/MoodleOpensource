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
import { SectionsService } from './sections.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Sections')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class SectionsController {
  constructor(private sectionsService: SectionsService) {}

  @Get('courses/:courseId/sections')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Listar secciones de un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de secciones.' })
  list(@Param('courseId') courseId: string) {
    return this.sectionsService.listByCourse(courseId);
  }

  @Post('courses/:courseId/sections')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear sección en un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 201, description: 'Sección creada.' })
  create(
    @Param('courseId') courseId: string,
    @Body() body: { title: string; summary?: string; isVisible?: boolean },
  ) {
    return this.sectionsService.create(courseId, body);
  }

  @Patch('sections/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar sección' })
  @ApiParam({ name: 'id', description: 'UUID de la sección' })
  @ApiResponse({ status: 200, description: 'Sección actualizada.' })
  update(
    @Param('id') id: string,
    @Body() body: { title?: string; summary?: string; isVisible?: boolean },
  ) {
    return this.sectionsService.update(id, body);
  }

  @Delete('sections/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Eliminar sección' })
  @ApiParam({ name: 'id', description: 'UUID de la sección' })
  @ApiResponse({ status: 200, description: 'Sección eliminada.' })
  remove(@Param('id') id: string) {
    return this.sectionsService.remove(id);
  }

  @Post('courses/:courseId/sections/reorder')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Reordenar secciones de un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Secciones reordenadas.' })
  reorder(
    @Param('courseId') courseId: string,
    @Body() body: { orderedIds: string[] },
  ) {
    return this.sectionsService.reorder(courseId, body.orderedIds);
  }
}
