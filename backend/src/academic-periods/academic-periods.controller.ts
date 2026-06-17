import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { AcademicPeriodsService } from './academic-periods.service';
import { CurrentOrg } from '../common/decorators/current-org.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';

@ApiTags('Academic Periods')
@ApiBearerAuth('access-token')
@Controller('academic-periods')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AcademicPeriodsController {
  constructor(private service: AcademicPeriodsService) {}

  @Get()
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Listar periodos académicos' })
  @ApiResponse({ status: 200, description: 'Lista de periodos.' })
  list(@CurrentOrg() orgId: string) { return this.service.list(orgId); }

  @Get(':id')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener periodo por ID' })
  @ApiParam({ name: 'id', description: 'UUID del periodo' })
  @ApiResponse({ status: 200, description: 'Periodo encontrado.' })
  findOne(@Param('id') id: string) { return this.service.findById(id); }

  @Post()
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Crear periodo académico' })
  @ApiResponse({ status: 201, description: 'Periodo creado.' })
  create(@CurrentOrg() orgId: string, @Body() body: { name: string; startDate: string; endDate: string; isActive?: boolean }) { return this.service.create(orgId, body); }

  @Patch(':id')
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Actualizar periodo académico' })
  @ApiParam({ name: 'id', description: 'UUID del periodo' })
  @ApiResponse({ status: 200, description: 'Periodo actualizado.' })
  update(@Param('id') id: string, @Body() body: { name?: string; startDate?: string; endDate?: string; isActive?: boolean }) { return this.service.update(id, body); }

  @Delete(':id')
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Eliminar periodo académico' })
  @ApiParam({ name: 'id', description: 'UUID del periodo' })
  @ApiResponse({ status: 200, description: 'Periodo eliminado.' })
  remove(@Param('id') id: string) { return this.service.remove(id); }
}
