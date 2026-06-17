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
import { TenantsService } from './tenants.service';
import { CreateOrganizationDto, UpdateOrganizationDto } from './dto/create-organization.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';

@ApiTags('Organizations')
@ApiBearerAuth('access-token')
@Controller('organizations')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TenantsController {
  constructor(private tenantsService: TenantsService) {}

  @Get()
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Listar organizaciones' })
  @ApiResponse({ status: 200, description: 'Lista de organizaciones.' })
  list() {
    return this.tenantsService.list();
  }

  @Get(':id')
  @RequirePermissions('org.view_reports')
  @ApiOperation({ summary: 'Obtener organización por ID' })
  @ApiParam({ name: 'id', description: 'UUID de la organización' })
  @ApiResponse({ status: 200, description: 'Organización encontrada.' })
  @ApiResponse({ status: 404, description: 'Organización no encontrada.' })
  findOne(@Param('id') id: string) {
    return this.tenantsService.findById(id);
  }

  @Post()
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Crear organización' })
  @ApiResponse({ status: 201, description: 'Organización creada.' })
  @ApiResponse({ status: 409, description: 'El slug ya existe.' })
  create(@Body() dto: CreateOrganizationDto) {
    return this.tenantsService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Actualizar organización' })
  @ApiParam({ name: 'id', description: 'UUID de la organización' })
  @ApiResponse({ status: 200, description: 'Organización actualizada.' })
  update(@Param('id') id: string, @Body() dto: UpdateOrganizationDto) {
    return this.tenantsService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions('org.manage')
  @ApiOperation({ summary: 'Eliminar organización' })
  @ApiParam({ name: 'id', description: 'UUID de la organización' })
  @ApiResponse({ status: 200, description: 'Organización eliminada.' })
  remove(@Param('id') id: string) {
    return this.tenantsService.remove(id);
  }
}
