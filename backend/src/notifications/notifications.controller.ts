import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { NotificationType } from '@prisma/client';

@ApiTags('Notifications')
@ApiBearerAuth('access-token')
@Controller('notifications')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'Listar notificaciones del usuario' })
  @ApiQuery({ name: 'unreadOnly', required: false }) @ApiQuery({ name: 'type', required: false }) @ApiQuery({ name: 'limit', required: false }) @ApiQuery({ name: 'offset', required: false })
  @ApiResponse({ status: 200, description: 'Lista de notificaciones.' })
  list(@CurrentUser() user: AuthenticatedUser, @Query('unreadOnly') unreadOnly?: string, @Query('type') type?: NotificationType, @Query('limit') limit?: string, @Query('offset') offset?: string) {
    return this.notificationsService.listForUser(user.id, { unreadOnly: unreadOnly === 'true', type, limit: limit ? parseInt(limit, 10) : undefined, offset: offset ? parseInt(offset, 10) : undefined });
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Contar notificaciones no leídas' })
  @ApiResponse({ status: 200, description: 'Cantidad de no leídas.' })
  unreadCount(@CurrentUser() user: AuthenticatedUser) { return this.notificationsService.unreadCount(user.id); }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Marcar notificación como leída' })
  @ApiParam({ name: 'id', description: 'UUID de la notificación' })
  @ApiResponse({ status: 200, description: 'Notificación marcada como leída.' })
  markRead(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) { return this.notificationsService.markRead(id, user.id); }

  @Patch('read-all')
  @ApiOperation({ summary: 'Marcar todas como leídas' })
  @ApiResponse({ status: 200, description: 'Todas marcadas como leídas.' })
  markAllRead(@CurrentUser() user: AuthenticatedUser) { return this.notificationsService.markAllRead(user.id); }
}
