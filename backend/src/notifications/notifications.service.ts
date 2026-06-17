import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService) {}

  async create(dto: {
    organizationId: string;
    userId: string;
    title: string;
    body: string;
    type?: NotificationType;
    link?: string;
    metadata?: Record<string, any>;
  }) {
    return this.prisma.notification.create({
      data: {
        organizationId: dto.organizationId,
        userId: dto.userId,
        title: dto.title,
        body: dto.body,
        type: dto.type ?? NotificationType.INFO,
        link: dto.link,
        metadata: dto.metadata ?? {},
      },
    });
  }

  async listForUser(
    userId: string,
    filter: { unreadOnly?: boolean; type?: NotificationType; limit?: number; offset?: number } = {},
  ) {
    const where: any = { userId };
    if (filter.unreadOnly) where.isRead = false;
    if (filter.type) where.type = filter.type;

    return this.prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: filter.limit ?? 50,
      skip: filter.offset ?? 0,
    });
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, isRead: false },
    });
  }

  async markRead(id: string, userId: string) {
    const notif = await this.prisma.notification.findUnique({ where: { id } });
    if (!notif) throw new NotFoundException('Notificación no encontrada');
    if (notif.userId !== userId) {
      // Silenciar; solo el dueño puede marcarla
      return notif;
    }
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { updated: result.count };
  }
}
