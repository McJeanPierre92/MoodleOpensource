import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { GradebookService } from './gradebook.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';

@ApiTags('Gradebook')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class GradebookController {
  constructor(private gradebookService: GradebookService, private prisma: PrismaService) {}

  @Get('courses/:courseId/grade-categories')
  @RequirePermissions('grade.view_all')
  @ApiOperation({ summary: 'Listar categorías de calificación' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de categorías.' })
  listCategories(@Param('courseId') courseId: string) { return this.gradebookService.listCategories(courseId); }

  @Post('courses/:courseId/grade-categories')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Crear categoría de calificación' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 201, description: 'Categoría creada.' })
  createCategory(@Param('courseId') courseId: string, @Body() body: { name: string; parentId?: string; weight?: number; aggregation?: any; dropLowest?: number }) {
    return this.gradebookService.createCategory(courseId, body);
  }

  @Patch('grade-categories/:id')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Actualizar categoría' })
  @ApiParam({ name: 'id', description: 'UUID de la categoría' })
  @ApiResponse({ status: 200, description: 'Categoría actualizada.' })
  updateCategory(@Param('id') id: string, @Body() body: any) { return this.gradebookService.updateCategory(id, body); }

  @Delete('grade-categories/:id')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Eliminar categoría' })
  @ApiParam({ name: 'id', description: 'UUID de la categoría' })
  @ApiResponse({ status: 200, description: 'Categoría eliminada.' })
  deleteCategory(@Param('id') id: string) { return this.gradebookService.deleteCategory(id); }

  @Get('courses/:courseId/grade-items')
  @RequirePermissions('grade.view_all')
  @ApiOperation({ summary: 'Listar ítems de calificación' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de ítems.' })
  listItems(@Param('courseId') courseId: string) { return this.gradebookService.listItems(courseId); }

  @Post('courses/:courseId/grade-items')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Crear ítem de calificación' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 201, description: 'Ítem creado.' })
  createItem(@Param('courseId') courseId: string, @Body() body: { name: string; categoryId?: string; activityId?: string; maxGrade?: number; weight?: number; aggregation?: any }) {
    return this.gradebookService.createItem(courseId, body);
  }

  @Patch('grade-items/:id')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Actualizar ítem' })
  @ApiParam({ name: 'id', description: 'UUID del ítem' })
  @ApiResponse({ status: 200, description: 'Ítem actualizado.' })
  updateItem(@Param('id') id: string, @Body() body: any) { return this.gradebookService.updateItem(id, body); }

  @Delete('grade-items/:id')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Eliminar ítem' })
  @ApiParam({ name: 'id', description: 'UUID del ítem' })
  @ApiResponse({ status: 200, description: 'Ítem eliminado.' })
  deleteItem(@Param('id') id: string) { return this.gradebookService.deleteItem(id); }

  @Get('courses/:courseId/grades/my')
  @RequirePermissions('grade.view_own')
  @ApiOperation({ summary: 'Ver mis calificaciones del curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Calificaciones del estudiante.' })
  myGrades(@Param('courseId') courseId: string, @CurrentUser() user: AuthenticatedUser) { return this.gradebookService.calculateForStudent(courseId, user.id); }

  @Get('courses/:courseId/gradebook')
  @RequirePermissions('grade.view_all')
  @ApiOperation({ summary: 'Ver libro de calificaciones del curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Libro de calificaciones.' })
  gradebook(@Param('courseId') courseId: string) { return this.gradebookService.listItems(courseId); }

  @Get('courses/:courseId/gradebook/student/:userId')
  @RequirePermissions('grade.view_all')
  @ApiOperation({ summary: 'Ver calificaciones de un estudiante' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiParam({ name: 'userId', description: 'UUID del usuario' })
  @ApiResponse({ status: 200, description: 'Calificaciones del estudiante.' })
  studentGradebook(@Param('courseId') courseId: string, @Param('userId') userId: string) { return this.gradebookService.calculateForStudent(courseId, userId); }

  @Post('courses/:courseId/gradebook/recalculate')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Recalcular calificaciones del curso' })
  @ApiParam({ name: 'courseId', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Cálculo iniciado.' })
  recalculate(@Param('courseId') courseId: string) { return this.gradebookService.recalculateCourseGrades(courseId); }

  @Post('grades')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Crear/actualizar nota' })
  @ApiResponse({ status: 200, description: 'Nota guardada.' })
  createGrade(@Body() body: { gradeItemId: string; userId: string; rawGrade: number; feedback?: string }) {
    return this.prisma.grade.upsert({
      where: { gradeItemId_userId: { gradeItemId: body.gradeItemId, userId: body.userId } },
      create: { gradeItemId: body.gradeItemId, userId: body.userId, rawGrade: body.rawGrade, finalGrade: body.rawGrade, feedback: body.feedback },
      update: { rawGrade: body.rawGrade, finalGrade: body.rawGrade, feedback: body.feedback, gradedAt: new Date() },
    });
  }

  @Patch('grades/:id/override')
  @RequirePermissions('grade.edit')
  @ApiOperation({ summary: 'Sobrescribir nota final' })
  @ApiParam({ name: 'id', description: 'UUID de la nota' })
  @ApiResponse({ status: 200, description: 'Nota sobrescrita.' })
  override(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser, @Body() body: { finalGrade: number; feedback?: string }) {
    return this.gradebookService.overrideGrade(id, user.id, body);
  }
}
