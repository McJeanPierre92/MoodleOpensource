import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { CoursesService } from './courses.service';
import { CreateCourseDto, UpdateCourseDto } from './dto/create-course.dto';
import { CurrentOrg } from '../common/decorators/current-org.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

@ApiTags('Courses')
@ApiBearerAuth('access-token')
@Controller('courses')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CoursesController {
  constructor(private coursesService: CoursesService) {}

  @Get()
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Listar cursos', description: 'Devuelve todos los cursos de la organización actual.' })
  @ApiQuery({ name: 'categoryId', required: false, description: 'Filtrar por categoría' })
  @ApiQuery({ name: 'isVisible', required: false, description: 'Filtrar por visibilidad (true/false)' })
  @ApiResponse({ status: 200, description: 'Lista de cursos.' })
  list(
    @CurrentOrg() orgId: string,
    @Query('categoryId') categoryId?: string,
    @Query('isVisible') isVisible?: string,
  ) {
    return this.coursesService.list(orgId, {
      categoryId,
      isVisible: isVisible === undefined ? undefined : isVisible === 'true',
    });
  }

  @Get(':id')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener curso por ID' })
  @ApiParam({ name: 'id', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Curso encontrado.' })
  @ApiResponse({ status: 404, description: 'Curso no encontrado.' })
  findOne(@Param('id') id: string) {
    return this.coursesService.findById(id);
  }

  @Post()
  @RequirePermissions('course.create')
  @ApiOperation({ summary: 'Crear curso' })
  @ApiResponse({ status: 201, description: 'Curso creado.' })
  create(@CurrentOrg() orgId: string, @Body() dto: CreateCourseDto) {
    return this.coursesService.create(orgId, dto);
  }

  @Patch(':id')
  @RequirePermissions('course.update')
  @ApiOperation({ summary: 'Actualizar curso' })
  @ApiParam({ name: 'id', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Curso actualizado.' })
  update(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.coursesService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('course.delete')
  @ApiOperation({ summary: 'Eliminar curso (soft delete)' })
  @ApiParam({ name: 'id', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Curso eliminado.' })
  remove(@Param('id') id: string) {
    return this.coursesService.softDelete(id);
  }

  @Get(':id/students')
  @RequirePermissions('enrollment.view')
  @ApiOperation({ summary: 'Listar estudiantes del curso' })
  @ApiParam({ name: 'id', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de estudiantes.' })
  listStudents(@Param('id') id: string) {
    return this.coursesService.listStudents(id);
  }

  @Get(':id/teachers')
  @RequirePermissions('enrollment.view')
  @ApiOperation({ summary: 'Listar docentes del curso' })
  @ApiParam({ name: 'id', description: 'UUID del curso' })
  @ApiResponse({ status: 200, description: 'Lista de docentes.' })
  listTeachers(@Param('id') id: string) {
    return this.coursesService.listTeachers(id);
  }
}
