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
import { EnrollmentsService } from './enrollments.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { EnrollmentRole, EnrollmentStatus } from '@prisma/client';

@ApiTags('Enrollments')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class EnrollmentsController {
  constructor(private enrollmentsService: EnrollmentsService) {}

  @Get('courses/:courseId/enrollments')
  @RequirePermissions('enrollment.view')
  @ApiOperation({ summary: 'Listar inscripciones de un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de inscripciones.' })
  list(@Param('courseId') courseId: string) {
    return this.enrollmentsService.listByCourse(courseId);
  }

  @Post('courses/:courseId/enrollments')
  @RequirePermissions('enrollment.manage')
  @ApiOperation({ summary: 'Inscribir usuario en un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 201, description: 'Usuario inscrito.' })
  @ApiResponse({ status: 409, description: 'Ya está inscrito.' })
  enroll(
    @Param('courseId') courseId: string,
    @Body() body: { userId: string; role?: EnrollmentRole },
  ) {
    return this.enrollmentsService.enroll(
      courseId,
      body.userId,
      body.role || EnrollmentRole.STUDENT,
    );
  }

  @Delete('courses/:courseId/enrollments/:userId')
  @RequirePermissions('enrollment.manage')
  @ApiOperation({ summary: 'Desinscribir usuario de un curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiParam({ name: 'userId', description: 'UUID del usuario' })
  @ApiResponse({ status: 200, description: 'Usuario desinscrito.' })
  unenroll(
    @Param('courseId') courseId: string,
    @Param('userId') userId: string,
  ) {
    return this.enrollmentsService.unenroll(courseId, userId);
  }

  @Patch('courses/:courseId/enrollments/:userId')
  @RequirePermissions('enrollment.manage')
  @ApiOperation({ summary: 'Actualizar inscripción (rol o estado)' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiParam({ name: 'userId', description: 'UUID del usuario' })
  @ApiResponse({ status: 200, description: 'Inscripción actualizada.' })
  update(
    @Param('courseId') courseId: string,
    @Param('userId') userId: string,
    @Body() body: { role?: EnrollmentRole; status?: EnrollmentStatus },
  ) {
    return this.enrollmentsService.update(courseId, userId, body);
  }
}
