import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityType } from '@prisma/client';

export interface CreateActivityInput {
  courseId: string;
  sectionId: string;
  type: ActivityType;
  title: string;
  description?: string;
  position?: number;
  availabilityFrom?: Date;
  availabilityTo?: Date;
  completionMode?: 'NONE' | 'MANUAL' | 'AUTOMATIC';
}

@Injectable()
export class ActivitiesService {
  constructor(private prisma: PrismaService) {}

  async findById(id: string) {
    const activity = await this.prisma.activity.findUnique({
      where: { id },
      include: {
        assignment: true,
        quiz: true,
        lesson: true,
        forum: true,
        resource: { include: { file: true } },
        scormActivity: true,
      },
    });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    return activity;
  }

  async listBySection(sectionId: string) {
    return this.prisma.activity.findMany({
      where: { sectionId },
      orderBy: { position: 'asc' },
      include: {
        assignment: true,
        quiz: true,
        lesson: true,
        forum: true,
        resource: { include: { file: true } },
      },
    });
  }

  async create(dto: CreateActivityInput) {
    const section = await this.prisma.courseSection.findUnique({
      where: { id: dto.sectionId },
    });
    if (!section) throw new NotFoundException('Sección no encontrada');
    if (section.courseId !== dto.courseId) {
      throw new BadRequestException('La sección no pertenece al curso');
    }

    const lastPosition = await this.prisma.activity.aggregate({
      where: { sectionId: dto.sectionId },
      _max: { position: true },
    });
    const nextPos = dto.position ?? (lastPosition._max.position ?? -1) + 1;

    const activity = await this.prisma.activity.create({
      data: {
        courseId: dto.courseId,
        sectionId: dto.sectionId,
        type: dto.type,
        title: dto.title,
        description: dto.description,
        position: nextPos,
        availabilityFrom: dto.availabilityFrom,
        availabilityTo: dto.availabilityTo,
        completionMode: dto.completionMode ?? 'NONE',
      },
    });

    // Crear fila hija según el tipo
    if (dto.type === 'RESOURCE_FILE' || dto.type === 'RESOURCE_URL' ||
        dto.type === 'RESOURCE_PAGE' || dto.type === 'RESOURCE_FOLDER') {
      await this.prisma.resource.create({
        data: {
          activityId: activity.id,
          resourceType: dto.type === 'RESOURCE_FILE' ? 'FILE' :
            dto.type === 'RESOURCE_URL' ? 'URL' :
            dto.type === 'RESOURCE_PAGE' ? 'PAGE' : 'FOLDER',
        },
      });
    }

    return this.findById(activity.id);
  }

  async update(
    id: string,
    dto: {
      title?: string;
      description?: string;
      isVisible?: boolean;
      availabilityFrom?: Date | null;
      availabilityTo?: Date | null;
      completionMode?: 'NONE' | 'MANUAL' | 'AUTOMATIC';
    },
  ) {
    await this.findById(id);
    return this.prisma.activity.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findById(id);
    // Cascade se encarga de las filas hijas
    await this.prisma.activity.delete({ where: { id } });
    return { deleted: true };
  }

  async reorder(sectionId: string, orderedIds: string[]) {
    const activities = await this.prisma.activity.findMany({
      where: { sectionId },
      select: { id: true },
    });
    const validIds = new Set(activities.map((a) => a.id));
    if (orderedIds.some((id) => !validIds.has(id))) {
      throw new BadRequestException('IDs de actividad inválidos');
    }

    await this.prisma.$transaction(
      orderedIds.map((id, idx) =>
        this.prisma.activity.update({
          where: { id },
          data: { position: idx },
        }),
      ),
    );
    return { reordered: true };
  }

  async markCompletion(activityId: string, userId: string) {
    return this.prisma.activityCompletion.upsert({
      where: { activityId_userId: { activityId, userId } },
      update: { completedAt: new Date() },
      create: { activityId, userId },
    });
  }

  async unmarkCompletion(activityId: string, userId: string) {
    await this.prisma.activityCompletion.deleteMany({
      where: { activityId, userId },
    });
    return { removed: true };
  }
}
