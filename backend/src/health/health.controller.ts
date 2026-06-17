import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  @ApiOperation({ summary: 'Health check', description: 'Verifica que el servicio esté funcionando.' })
  @ApiResponse({ status: 200, description: 'Servicio operativo.' })
  check() {
    return { status: 'ok', timestamp: new Date().toISOString(), service: 'moodle-opensource-backend', version: '0.1.0' };
  }
}
