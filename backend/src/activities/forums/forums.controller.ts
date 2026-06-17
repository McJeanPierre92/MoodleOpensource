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
import { ForumsService } from './forums.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { ForumType } from '@prisma/client';

@ApiTags('Forums')
@ApiBearerAuth('access-token')
@Controller()
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ForumsController {
  constructor(private forumsService: ForumsService) {}

  @Get('activities/:activityId/forum')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener configuración del foro' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Foro encontrado.' })
  findByActivity(@Param('activityId') activityId: string) {
    return this.forumsService.findByActivityId(activityId);
  }

  @Post('activities/:activityId/forum')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Crear foro para una actividad' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 201, description: 'Foro creado.' })
  create(
    @Param('activityId') activityId: string,
    @Body() body: { forumType?: ForumType; allowAnonymous?: boolean; requireApproval?: boolean; maxAttachmentMb?: number },
  ) {
    return this.forumsService.create(activityId, body);
  }

  @Patch('activities/:activityId/forum')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Actualizar foro' })
  @ApiParam({ name: 'activityId', description: 'UUID de la actividad' })
  @ApiResponse({ status: 200, description: 'Foro actualizado.' })
  update(@Param('activityId') activityId: string, @Body() body: any) {
    return this.forumsService.update(activityId, body);
  }

  @Get('forums/:forumId/discussions')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Listar discusiones del foro' })
  @ApiParam({ name: 'forumId', description: 'UUID del foro' })
  @ApiQuery({ name: 'page', required: false, description: 'Número de página' })
  @ApiQuery({ name: 'pageSize', required: false, description: 'Tamaño de página' })
  @ApiResponse({ status: 200, description: 'Lista de discusiones.' })
  listDiscussions(
    @Param('forumId') forumId: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.forumsService.listDiscussions(forumId, page ? parseInt(page, 10) : 1, pageSize ? parseInt(pageSize, 10) : 20);
  }

  @Post('forums/:forumId/discussions')
  @RequirePermissions('forum.post')
  @ApiOperation({ summary: 'Crear discusión en un foro' })
  @ApiParam({ name: 'forumId', description: 'UUID del foro' })
  @ApiResponse({ status: 201, description: 'Discusión creada.' })
  createDiscussion(
    @Param('forumId') forumId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { title: string; content: string },
  ) {
    return this.forumsService.createDiscussion(forumId, user.id, body);
  }

  @Get('discussions/:id')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener discusión con posts' })
  @ApiParam({ name: 'id', description: 'UUID de la discusión' })
  @ApiResponse({ status: 200, description: 'Discusión encontrada.' })
  getDiscussion(@Param('id') id: string) {
    return this.forumsService.getDiscussionWithPosts(id);
  }

  @Patch('discussions/:id/pin')
  @RequirePermissions('forum.moderate')
  @ApiOperation({ summary: 'Fijar/desfijar discusión' })
  @ApiParam({ name: 'id', description: 'UUID de la discusión' })
  @ApiResponse({ status: 200, description: 'Estado actualizado.' })
  pin(@Param('id') id: string, @Body() body: { isPinned: boolean }) {
    return this.forumsService.pinDiscussion(id, body.isPinned);
  }

  @Patch('discussions/:id/lock')
  @RequirePermissions('forum.moderate')
  @ApiOperation({ summary: 'Bloquear/desbloquear discusión' })
  @ApiParam({ name: 'id', description: 'UUID de la discusión' })
  @ApiResponse({ status: 200, description: 'Estado actualizado.' })
  lock(@Param('id') id: string, @Body() body: { isLocked: boolean }) {
    return this.forumsService.lockDiscussion(id, body.isLocked);
  }

  @Delete('discussions/:id')
  @RequirePermissions('forum.moderate')
  @ApiOperation({ summary: 'Eliminar discusión' })
  @ApiParam({ name: 'id', description: 'UUID de la discusión' })
  @ApiResponse({ status: 200, description: 'Discusión eliminada.' })
  deleteDiscussion(@Param('id') id: string) {
    return this.forumsService.deleteDiscussion(id);
  }

  @Post('discussions/:discussionId/posts')
  @RequirePermissions('forum.post')
  @ApiOperation({ summary: 'Crear post en una discusión' })
  @ApiParam({ name: 'discussionId', description: 'UUID de la discusión' })
  @ApiResponse({ status: 201, description: 'Post creado.' })
  createPost(
    @Param('discussionId') discussionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { content: string; parentId?: string },
  ) {
    return this.forumsService.createPost(discussionId, user.id, body);
  }

  @Patch('posts/:id')
  @RequirePermissions('forum.post')
  @ApiOperation({ summary: 'Editar post' })
  @ApiParam({ name: 'id', description: 'UUID del post' })
  @ApiResponse({ status: 200, description: 'Post actualizado.' })
  updatePost(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { content: string },
  ) {
    return this.forumsService.updatePost(id, user.id, body);
  }

  @Delete('posts/:id')
  @RequirePermissions('forum.moderate')
  @ApiOperation({ summary: 'Eliminar post' })
  @ApiParam({ name: 'id', description: 'UUID del post' })
  @ApiResponse({ status: 200, description: 'Post eliminado.' })
  deletePost(@Param('id') id: string) {
    return this.forumsService.deletePost(id, '');
  }

  @Post('forums/:forumId/subscribe')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Suscribirse al foro' })
  @ApiParam({ name: 'forumId', description: 'UUID del foro' })
  @ApiResponse({ status: 200, description: 'Suscrito.' })
  subscribe(@Param('forumId') forumId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.forumsService.subscribe(forumId, user.id);
  }

  @Delete('forums/:forumId/subscribe')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Desuscribirse del foro' })
  @ApiParam({ name: 'forumId', description: 'UUID del foro' })
  @ApiResponse({ status: 200, description: 'Desuscrito.' })
  unsubscribe(@Param('forumId') forumId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.forumsService.unsubscribe(forumId, user.id);
  }

  @Get('forums/:forumId/subscribe')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Verificar suscripción al foro' })
  @ApiParam({ name: 'forumId', description: 'UUID del foro' })
  @ApiResponse({ status: 200, description: 'Estado de suscripción.' })
  isSubscribed(@Param('forumId') forumId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.forumsService.isSubscribed(forumId, user.id);
  }
}
