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
import { AssignmentsService } from './assignments.service';
import { SubmissionsService } from './submissions.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Assignments')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AssignmentsController {
  constructor(
    private assignmentsService: AssignmentsService,
    private submissionsService: SubmissionsService,
  ) {}

  @Get('activities/:activityId/assignment')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener configuración de tarea' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Tarea encontrada.' })
  getAssignment(@Param('activityId') activityId: string) {
    return this.assignmentsService.findByActivityId(activityId);
  }

  @Post('activities/:activityId/assignment')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear tarea para una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 201, description: 'Tarea creada.' })
  createAssignment(
    @Param('activityId') activityId: string,
    @Body() body: {
      dueDate: string;
      cutOffDate?: string;
      allowLateSubmissions?: boolean;
      maxGrade?: number;
      submissionTypes?: string[];
      maxFiles?: number;
      maxFileSizeMb?: number;
      instructions?: string;
    },
  ) {
    return this.assignmentsService.create(activityId, body);
  }

  @Patch('activities/:activityId/assignment')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar tarea' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Tarea actualizada.' })
  updateAssignment(@Param('activityId') activityId: string, @Body() body: any) {
    return this.assignmentsService.update(activityId, body);
  }

  @Get('assignments/:assignmentId/submissions')
  @RequirePermissions('assignment.grade')
  @ApiOperation({ summary: 'Listar entregas de una tarea' })
  @ApiParam({ name: 'assignmentId', description: 'UUID de la tarea' })
  @ApiResponse({ status: 200, description: 'Lista de entregas.' })
  listSubmissions(@Param('assignmentId') assignmentId: string) {
    return this.submissionsService.listByAssignment(assignmentId);
  }

  @Get('assignments/:assignmentId/my-submission')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Ver mi entrega de una tarea' })
  @ApiParam({ name: 'assignmentId', description: 'UUID de la tarea' })
  @ApiResponse({ status: 200, description: 'Entrega encontrada.' })
  mySubmission(
    @Param('assignmentId') assignmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.submissionsService.getMySubmission(assignmentId, user.id);
  }

  @Post('assignments/:assignmentId/submit')
  @RequirePermissions('assignment.submit')
  @ApiOperation({ summary: 'Entregar tarea' })
  @ApiParam({ name: 'assignmentId', description: 'UUID de la tarea' })
  @ApiResponse({ status: 201, description: 'Tarea entregada.' })
  submit(
    @Param('assignmentId') assignmentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { contentText?: string; fileIds?: string[] },
  ) {
    return this.submissionsService.submit(assignmentId, user.id, body);
  }

  @Patch('submissions/:id/grade')
  @RequirePermissions('assignment.grade')
  @ApiOperation({ summary: 'Calificar entrega' })
  @ApiParam({ name: 'id', description: 'UUID de la entrega' })
  @ApiResponse({ status: 200, description: 'Entrega calificada.' })
  grade(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { grade: number; feedback?: string; feedbackFileIds?: string[] },
  ) {
    return this.submissionsService.grade(id, user.id, body);
  }

  @Post('submissions/:id/return')
  @RequirePermissions('assignment.grade')
  @ApiOperation({ summary: 'Devolver entrega al estudiante' })
  @ApiParam({ name: 'id', description: 'UUID de la entrega' })
  @ApiResponse({ status: 200, description: 'Entrega devuelta.' })
  returnSubmission(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.submissionsService.return(id, user.id);
  }
}
