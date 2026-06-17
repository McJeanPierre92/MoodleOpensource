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
import { LessonsService } from './lessons.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Lessons')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class LessonsController {
  constructor(private lessonsService: LessonsService) {}

  @Get('activities/:activityId/lesson')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener configuración de la lección' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Lección encontrada.' })
  getLesson(@Param('activityId') activityId: string) {
    return this.lessonsService.findByActivityId(activityId);
  }

  @Post('activities/:activityId/lesson')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear lección para una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 201, description: 'Lección creada.' })
  createLesson(
    @Param('activityId') activityId: string,
    @Body() body: { allowRetake?: boolean; maxAttempts?: number; passingScore?: number; showProgress?: boolean },
  ) {
    return this.lessonsService.create(activityId, body);
  }

  @Patch('activities/:activityId/lesson')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar lección' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Lección actualizada.' })
  updateLesson(@Param('activityId') activityId: string, @Body() body: any) {
    return this.lessonsService.update(activityId, body);
  }

  @Post('lessons/:lessonId/pages')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Agregar página a la lección' })
  @ApiParam({ name: 'lessonId', description: 'UUID de la lección' })
  @ApiResponse({ status: 201, description: 'Página agregada.' })
  addPage(@Param('lessonId') lessonId: string, @Body() body: { title: string; content: string; pageType?: 'CONTENT' | 'QUESTION' }) {
    return this.lessonsService.addPage(lessonId, body);
  }

  @Patch('pages/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar página' })
  @ApiParam({ name: 'id', description: 'UUID de la página' })
  @ApiResponse({ status: 200, description: 'Página actualizada.' })
  updatePage(@Param('id') id: string, @Body() body: any) {
    return this.lessonsService.updatePage(id, body);
  }

  @Delete('pages/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Eliminar página' })
  @ApiParam({ name: 'id', description: 'UUID de la página' })
  @ApiResponse({ status: 200, description: 'Página eliminada.' })
  deletePage(@Param('id') id: string) {
    return this.lessonsService.deletePage(id);
  }

  @Post('lessons/:lessonId/pages/reorder')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Reordenar páginas de la lección' })
  @ApiParam({ name: 'lessonId', description: 'UUID de la lección' })
  @ApiResponse({ status: 200, description: 'Páginas reordenadas.' })
  reorderPages(@Param('lessonId') lessonId: string, @Body() body: { orderedIds: string[] }) {
    return this.lessonsService.reorderPages(lessonId, body.orderedIds);
  }

  @Post('pages/:pageId/answers')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Agregar respuesta a una página' })
  @ApiParam({ name: 'pageId', description: 'UUID de la página' })
  @ApiResponse({ status: 201, description: 'Respuesta agregada.' })
  addAnswer(@Param('pageId') pageId: string, @Body() body: { answerText: string; score?: number; feedback?: string; jumpToPageId?: string }) {
    return this.lessonsService.addAnswer(pageId, body);
  }

  @Patch('answers/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar respuesta' })
  @ApiParam({ name: 'id', description: 'UUID de la respuesta' })
  @ApiResponse({ status: 200, description: 'Respuesta actualizada.' })
  updateAnswer(@Param('id') id: string, @Body() body: any) {
    return this.lessonsService.updateAnswer(id, body);
  }

  @Delete('answers/:id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Eliminar respuesta' })
  @ApiParam({ name: 'id', description: 'UUID de la respuesta' })
  @ApiResponse({ status: 200, description: 'Respuesta eliminada.' })
  deleteAnswer(@Param('id') id: string) {
    return this.lessonsService.deleteAnswer(id);
  }

  @Post('lessons/:lessonId/start')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Iniciar intento de lección' })
  @ApiParam({ name: 'lessonId', description: 'UUID de la lección' })
  @ApiResponse({ status: 200, description: 'Intento iniciado.' })
  start(@Param('lessonId') lessonId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.lessonsService.startAttempt(lessonId, user.id);
  }

  @Post('lessons/:lessonId/pages/:pageId/answer')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Responder página de lección' })
  @ApiParam({ name: 'lessonId', description: 'UUID de la lección' })
  @ApiParam({ name: 'pageId', description: 'UUID de la página' })
  @ApiResponse({ status: 200, description: 'Respuesta registrada.' })
  answerPage(
    @Param('lessonId') lessonId: string,
    @Param('pageId') pageId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { answer: string },
  ) {
    return this.lessonsService.answerPage(lessonId, pageId, body.answer, user.id);
  }

  @Get('lessons/:lessonId/attempts')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Ver mis intentos de lección' })
  @ApiParam({ name: 'lessonId', description: 'UUID de la lección' })
  @ApiResponse({ status: 200, description: 'Lista de intentos.' })
  myAttempts(@Param('lessonId') lessonId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.lessonsService.getMyAttempts(lessonId, user.id);
  }
}
