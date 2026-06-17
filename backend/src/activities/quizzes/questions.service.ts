import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QuestionType, QuestionCategory } from '@prisma/client';

@Injectable()
export class QuestionsService {
  constructor(private prisma: PrismaService) {}

  // === Question Categories ===

  async listCategories(organizationId: string) {
    return this.prisma.questionCategory.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { questions: true } } },
    });
  }

  async createCategory(
    organizationId: string,
    dto: { name: string; description?: string; courseId?: string; parentId?: string },
  ) {
    return this.prisma.questionCategory.create({
      data: {
        organizationId,
        name: dto.name,
        description: dto.description,
        courseId: dto.courseId,
        parentId: dto.parentId,
      },
    });
  }

  async deleteCategory(id: string) {
    await this.prisma.questionCategory.delete({ where: { id } });
    return { deleted: true };
  }

  // === Questions ===

  async listByCategory(categoryId: string) {
    return this.prisma.question.findMany({
      where: { categoryId },
      orderBy: { createdAt: 'desc' },
      include: { options: { orderBy: { position: 'asc' } } },
    });
  }

  async findById(id: string) {
    const q = await this.prisma.question.findUnique({
      where: { id },
      include: { options: { orderBy: { position: 'asc' } } },
    });
    if (!q) throw new NotFoundException('Pregunta no encontrada');
    return q;
  }

  async create(dto: {
    categoryId: string;
    type: QuestionType;
    title?: string;
    questionText: string;
    defaultPoints?: number;
    config?: Record<string, any>;
    options?: Array<{
      text: string;
      isCorrect?: boolean;
      feedback?: string;
      position?: number;
      value?: number;
    }>;
  }) {
    return this.prisma.question.create({
      data: {
        categoryId: dto.categoryId,
        type: dto.type,
        title: dto.title,
        questionText: dto.questionText,
        defaultPoints: dto.defaultPoints ?? 1.0,
        config: dto.config ?? {},
        options: {
          create: (dto.options ?? []).map((o) => ({
            text: o.text,
            isCorrect: o.isCorrect ?? false,
            feedback: o.feedback,
            position: o.position ?? 0,
            value: o.value,
          })),
        },
      },
      include: { options: true },
    });
  }

  async update(id: string, dto: {
    title?: string;
    questionText?: string;
    defaultPoints?: number;
    config?: Record<string, any>;
  }) {
    await this.findById(id);
    return this.prisma.question.update({ where: { id }, data: dto });
  }

  async delete(id: string) {
    await this.findById(id);
    await this.prisma.question.delete({ where: { id } });
    return { deleted: true };
  }
}
