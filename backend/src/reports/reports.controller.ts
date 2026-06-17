import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentOrg } from '../common/decorators/current-org.decorator';

@ApiTags('Reports')
@ApiBearerAuth('access-token')
@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('institutionalSummary')
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Resumen institucional' })
  @ApiResponse({ status: 200, description: 'Resumen generado.' })
  summary(@CurrentOrg() orgId: string) { return this.reportsService.institutionalSummary(orgId); }

  @Get('enrollment-stats')
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Estadísticas de inscripciones' })
  @ApiQuery({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Estadísticas generadas.' })
  enrollmentStats(@Query('courseId') courseId: string) { return this.reportsService.enrollmentStats(courseId); }

  @Get('grade-distribution')
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Distribución de calificaciones' })
  @ApiQuery({ name: 'courseId', description: 'UUID del curso' })
  @ApiQuery({ name: 'maxGrade', required: false })
  @ApiResponse({ status: 200, description: 'Distribución generada.' })
  gradeDistribution(@Query('courseId') courseId: string, @Query('maxGrade') maxGrade?: string) { return this.reportsService.gradeDistribution(courseId, maxGrade ? parseFloat(maxGrade) : 10); }

  @Get('completion-rates')
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Tasas de completitud' })
  @ApiQuery({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Tasas generadas.' })
  completionRates(@Query('courseId') courseId: string) { return this.reportsService.completionRates(courseId); }
}
