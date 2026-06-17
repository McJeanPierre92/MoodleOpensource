import {
  Body, Controller, Delete, Get, Param, Post, Put, Query, Req, Res, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { FilesService } from './files.service';
import { MinioService } from './storage/minio.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import { CurrentUser, AuthenticatedUser } from '../common/decorators/current-user.decorator';
import type { Request, Response } from 'express';

@ApiTags('Files')
@ApiBearerAuth('access-token')
@Controller('files')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FilesController {
  constructor(private filesService: FilesService, private minio: MinioService) {}

  @Post('upload/request')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Solicitar URL de subida', description: 'Genera una URL presignada para subir un archivo.' })
  @ApiResponse({ status: 201, description: 'URL de subida generada.' })
  requestUpload(@CurrentUser() user: AuthenticatedUser, @Body() body: { fileName: string; mimeType: string; sizeBytes: number; bucket?: string; isPublic?: boolean }) {
    return this.filesService.requestUpload({ fileName: body.fileName, mimeType: body.mimeType, sizeBytes: body.sizeBytes, bucket: body.bucket, isPublic: body.isPublic, userId: user.id });
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirmar subida completada' })
  @ApiParam({ name: 'id', description: 'UUID del archivo' })
  @ApiResponse({ status: 200, description: 'Subida confirmada.' })
  confirmUpload(@Param('id') id: string) { return this.filesService.confirmUpload(id).then(() => ({ confirmed: true })); }

  @Get(':id/download')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Obtener URL de descarga' })
  @ApiParam({ name: 'id', description: 'UUID del archivo' })
  @ApiResponse({ status: 200, description: 'URL de descarga generada.' })
  async downloadUrl(@Param('id') id: string) { const url = await this.filesService.getDownloadUrl(id); return { url }; }

  @Post('upload/buffer')
  @RequirePermissions('course.read')
  @ApiOperation({ summary: 'Solicitar URL para subida por buffer' })
  @ApiResponse({ status: 201, description: 'URL de subida generada.' })
  async uploadBuffer(@CurrentUser() user: AuthenticatedUser, @Body() body: { fileName: string; mimeType: string; sizeBytes: number; bucket?: string }) {
    return this.filesService.requestUpload({ fileName: body.fileName, mimeType: body.mimeType, sizeBytes: body.sizeBytes, bucket: body.bucket, userId: user.id });
  }

  @Get('internal-download')
  @ApiOperation({ summary: 'Descarga interna (stream)' })
  @ApiQuery({ name: 'bucket' }) @ApiQuery({ name: 'path' }) @ApiQuery({ name: 'expires' })
  async internalDownload(@Query('bucket') bucket: string, @Query('path') objectPath: string, @Query('expires') expires: string, @Res() res: Response) {
    if (Date.now() > parseInt(expires, 10)) { return res.status(410).json({ message: 'URL expirada' }); }
    if (this.minio.getDriver() !== 'fs') { return res.status(400).json({ message: 'Driver no es filesystem' }); }
    const file = await this.filesService.findById(objectPath.split('/').pop()?.split('.')[0] || '').catch(() => null);
    const stream = this.filesService.getReadStream(bucket, objectPath);
    if (file) { res.setHeader('Content-Type', file.mimeType); res.setHeader('Content-Disposition', `inline; filename="${file.originalName}"`); }
    stream.pipe(res);
  }

  @Put('internal-upload')
  @ApiOperation({ summary: 'Subida interna (stream)' })
  @ApiQuery({ name: 'bucket' }) @ApiQuery({ name: 'path' }) @ApiQuery({ name: 'expires' })
  async internalUpload(@Query('bucket') bucket: string, @Query('path') objectPath: string, @Query('expires') expires: string, @Req() req: Request, @Res() res: Response) {
    if (Date.now() > parseInt(expires, 10)) { return res.status(410).json({ message: 'URL expirada' }); }
    if (this.minio.getDriver() !== 'fs') { return res.status(400).json({ message: 'Driver no es filesystem' }); }
    const writeStream = this.filesService.getWriteStream(bucket, objectPath);
    let bytes = 0; req.on('data', (chunk: Buffer) => { bytes += chunk.length; }); req.pipe(writeStream);
    writeStream.on('finish', () => { res.status(200).json({ ok: true, bytes }); });
    writeStream.on('error', (err) => { res.status(500).json({ message: 'Error escribiendo archivo', error: String(err) }); });
  }

  @Delete(':id')
  @RequirePermissions('course.manage_content')
  @ApiOperation({ summary: 'Eliminar archivo' })
  @ApiParam({ name: 'id', description: 'UUID del archivo' })
  @ApiResponse({ status: 200, description: 'Archivo eliminado.' })
  async delete(@Param('id') id: string) { await this.filesService.delete(id); return { deleted: true }; }
}
