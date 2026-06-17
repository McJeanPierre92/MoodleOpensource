import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_EVENTS, ForumPostCreatedPayload } from '../../events/lms-events';
import { ForumType } from '@prisma/client';

@Injectable()
export class ForumsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  // === Forum (config) ===

  async findByActivityId(activityId: string) {
    const forum = await this.prisma.forum.findUnique({
      where: { activityId },
      include: {
        activity: true,
        _count: { select: { discussions: true, subscriptions: true } },
      },
    });
    if (!forum) throw new NotFoundException('Foro no encontrado');
    return forum;
  }

  async create(activityId: string, dto: {
    forumType?: ForumType;
    allowAnonymous?: boolean;
    requireApproval?: boolean;
    maxAttachmentMb?: number;
  }) {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (activity.type !== 'FORUM') {
      throw new BadRequestException('La actividad no es de tipo FORUM');
    }
    return this.prisma.forum.create({
      data: {
        activityId,
        forumType: dto.forumType ?? ForumType.GENERAL,
        allowAnonymous: dto.allowAnonymous ?? false,
        requireApproval: dto.requireApproval ?? false,
        maxAttachmentMb: dto.maxAttachmentMb ?? 10,
      },
    });
  }

  async update(activityId: string, dto: any) {
    await this.findByActivityId(activityId);
    return this.prisma.forum.update({ where: { activityId }, data: dto });
  }

  // === Discussions ===

  async listDiscussions(forumId: string, page = 1, pageSize = 20) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.forumDiscussion.findMany({
        where: { forumId },
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          _count: { select: { posts: true } },
        },
      }),
      this.prisma.forumDiscussion.count({ where: { forumId } }),
    ]);
    return { items, total, page, pageSize };
  }

  async createDiscussion(forumId: string, userId: string, dto: {
    title: string;
    content: string;
  }) {
    const forum = await this.prisma.forum.findUnique({
      where: { id: forumId },
      include: { activity: true },
    });
    if (!forum) throw new NotFoundException('Foro no encontrado');

    const discussion = await this.prisma.forumDiscussion.create({
      data: {
        forumId,
        userId,
        title: dto.title,
        posts: {
          create: {
            userId,
            content: dto.content,
            isApproved: !forum.requireApproval,
          },
        },
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        posts: true,
      },
    });

    this.eventEmitter.emit(LMS_EVENTS.FORUM_DISCUSSION_CREATED, {
      discussionId: discussion.id,
      forumId,
      activityId: forum.activityId,
      authorId: userId,
      courseId: forum.activity.courseId,
    });

    return discussion;
  }

  async pinDiscussion(discussionId: string, isPinned: boolean) {
    return this.prisma.forumDiscussion.update({
      where: { id: discussionId },
      data: { isPinned },
    });
  }

  async lockDiscussion(discussionId: string, isLocked: boolean) {
    return this.prisma.forumDiscussion.update({
      where: { id: discussionId },
      data: { isLocked },
    });
  }

  async deleteDiscussion(discussionId: string) {
    await this.prisma.forumDiscussion.delete({ where: { id: discussionId } });
    return { deleted: true };
  }

  // === Posts ===

  async getDiscussionWithPosts(discussionId: string) {
    const discussion = await this.prisma.forumDiscussion.findUnique({
      where: { id: discussionId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        posts: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          },
        },
      },
    });
    if (!discussion) throw new NotFoundException('Discusión no encontrada');
    return discussion;
  }

  async createPost(
    discussionId: string,
    userId: string,
    dto: { content: string; parentId?: string },
  ) {
    const discussion = await this.prisma.forumDiscussion.findUnique({
      where: { id: discussionId },
      include: { forum: { include: { activity: true } } },
    });
    if (!discussion) throw new NotFoundException('Discusión no encontrada');
    if (discussion.isLocked) {
      throw new BadRequestException('La discusión está bloqueada');
    }
    if (dto.parentId) {
      const parent = await this.prisma.forumPost.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent || parent.discussionId !== discussionId) {
        throw new BadRequestException('Post padre inválido');
      }
    }

    const forum = discussion.forum;
    const post = await this.prisma.forumPost.create({
      data: {
        discussionId,
        userId,
        content: dto.content,
        parentId: dto.parentId,
        isApproved: !forum.requireApproval,
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      },
    });

    // Actualizar updatedAt de la discusión
    await this.prisma.forumDiscussion.update({
      where: { id: discussionId },
      data: { updatedAt: new Date() },
    });

    const payload: ForumPostCreatedPayload = {
      postId: post.id,
      discussionId,
      forumId: forum.id,
      activityId: forum.activityId,
      authorId: userId,
      courseId: forum.activity.courseId,
      isReply: !!dto.parentId,
    };
    this.eventEmitter.emit(LMS_EVENTS.FORUM_POST_CREATED, payload);

    return post;
  }

  async updatePost(postId: string, userId: string, dto: { content: string }) {
    const post = await this.prisma.forumPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post no encontrado');
    if (post.userId !== userId) {
      throw new BadRequestException('Solo el autor puede editar');
    }
    return this.prisma.forumPost.update({
      where: { id: postId },
      data: { content: dto.content, updatedAt: new Date() },
    });
  }

  async deletePost(postId: string, _userId: string) {
    await this.prisma.forumPost.delete({ where: { id: postId } });
    return { deleted: true };
  }

  // === Subscriptions ===

  async subscribe(forumId: string, userId: string) {
    return this.prisma.forumSubscription.upsert({
      where: { forumId_userId: { forumId, userId } },
      update: {},
      create: { forumId, userId },
    });
  }

  async unsubscribe(forumId: string, userId: string) {
    await this.prisma.forumSubscription.delete({
      where: { forumId_userId: { forumId, userId } },
    }).catch(() => null);
    return { removed: true };
  }

  async isSubscribed(forumId: string, userId: string) {
    const sub = await this.prisma.forumSubscription.findUnique({
      where: { forumId_userId: { forumId, userId } },
    });
    return { subscribed: !!sub };
  }
}
