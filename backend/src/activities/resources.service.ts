import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FilesService } from '../files/files.service';
import { ResourceType } from '@prisma/client';

@Injectable()
export class ResourcesService {
  constructor(
    private prisma: PrismaService,
    private filesService: FilesService,
  ) {}

  async findByActivityId(activityId: string) {
    const resource = await this.prisma.resource.findUnique({
      where: { activityId },
      include: { file: true, activity: true },
    });
    if (!resource) throw new NotFoundException('Recurso no encontrado');
    return resource;
  }

  async update(
    activityId: string,
    dto: { content?: string; fileId?: string; displayMode?: string },
  ) {
    const resource = await this.findByActivityId(activityId);

    if (dto.fileId !== undefined) {
      if (dto.fileId) {
        const file = await this.prisma.file.findUnique({ where: { id: dto.fileId } });
        if (!file) throw new NotFoundException('Archivo no encontrado');
      }
    }

    return this.prisma.resource.update({
      where: { id: resource.id },
      data: {
        content: dto.content,
        fileId: dto.fileId,
        displayMode: dto.displayMode,
      },
      include: { file: true },
    });
  }

  async uploadFile(
    activityId: string,
    fileId: string,
    uploaderId: string,
  ) {
    const resource = await this.findByActivityId(activityId);
    if (resource.resourceType !== ResourceType.FILE) {
      throw new BadRequestException(
        'Este recurso no es de tipo FILE',
      );
    }
    const file = await this.prisma.file.findUnique({ where: { id: fileId } });
    if (!file) throw new NotFoundException('Archivo no encontrado');
    if (file.uploadedById !== uploaderId) {
      throw new BadRequestException('No autorizado para usar este archivo');
    }
    return this.prisma.resource.update({
      where: { id: resource.id },
      data: { fileId },
      include: { file: true },
    });
  }
}
