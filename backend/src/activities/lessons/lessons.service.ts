import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class LessonsService {
  constructor(private prisma: PrismaService) {}

  async findByActivityId(activityId: string) {
    const lesson = await this.prisma.lesson.findUnique({
      where: { activityId },
      include: {
        activity: true,
        pages: {
          orderBy: { position: 'asc' },
          include: {
            answers: { orderBy: { id: 'asc' } },
          },
        },
      },
    });
    if (!lesson) throw new NotFoundException('Lección no encontrada');
    return lesson;
  }

  async create(activityId: string, dto: {
    allowRetake?: boolean;
    maxAttempts?: number;
    passingScore?: number;
    showProgress?: boolean;
  }) {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (activity.type !== 'LESSON') {
      throw new BadRequestException('La actividad no es de tipo LESSON');
    }
    return this.prisma.lesson.create({
      data: {
        activityId,
        allowRetake: dto.allowRetake ?? true,
        maxAttempts: dto.maxAttempts ?? 1,
        passingScore: dto.passingScore,
        showProgress: dto.showProgress ?? true,
      },
    });
  }

  async update(activityId: string, dto: {
    allowRetake?: boolean;
    maxAttempts?: number;
    passingScore?: number | null;
    showProgress?: boolean;
  }) {
    await this.findByActivityId(activityId);
    return this.prisma.lesson.update({ where: { activityId }, data: dto });
  }

  // === Pages ===

  async addPage(lessonId: string, dto: { title: string; content: string; pageType?: 'CONTENT' | 'QUESTION' }) {
    const last = await this.prisma.lessonPage.aggregate({
      where: { lessonId },
      _max: { position: true },
    });
    return this.prisma.lessonPage.create({
      data: {
        lessonId,
        title: dto.title,
        content: dto.content,
        pageType: dto.pageType ?? 'CONTENT',
        position: (last._max.position ?? -1) + 1,
      },
    });
  }

  async updatePage(pageId: string, dto: { title?: string; content?: string; pageType?: string }) {
    const page = await this.prisma.lessonPage.findUnique({ where: { id: pageId } });
    if (!page) throw new NotFoundException('Página no encontrada');
    return this.prisma.lessonPage.update({ where: { id: pageId }, data: dto });
  }

  async deletePage(pageId: string) {
    await this.prisma.lessonPage.delete({ where: { id: pageId } });
    return { deleted: true };
  }

  async reorderPages(lessonId: string, orderedIds: string[]) {
    const pages = await this.prisma.lessonPage.findMany({
      where: { lessonId },
      select: { id: true },
    });
    const valid = new Set(pages.map((p) => p.id));
    if (orderedIds.some((id) => !valid.has(id))) {
      throw new BadRequestException('IDs de página inválidos');
    }
    await this.prisma.$transaction(
      orderedIds.map((id, idx) =>
        this.prisma.lessonPage.update({
          where: { id },
          data: { position: idx },
        }),
      ),
    );
    return { reordered: true };
  }

  // === Answers (branching) ===

  async addAnswer(pageId: string, dto: {
    answerText: string;
    score?: number;
    feedback?: string;
    jumpToPageId?: string;
  }) {
    return this.prisma.lessonPageAnswer.create({
      data: {
        pageId,
        answerText: dto.answerText,
        score: dto.score ?? 0,
        feedback: dto.feedback,
        jumpToPageId: dto.jumpToPageId,
      },
    });
  }

  async updateAnswer(answerId: string, dto: {
    answerText?: string;
    score?: number;
    feedback?: string;
    jumpToPageId?: string;
  }) {
    return this.prisma.lessonPageAnswer.update({
      where: { id: answerId },
      data: dto,
    });
  }

  async deleteAnswer(answerId: string) {
    await this.prisma.lessonPageAnswer.delete({ where: { id: answerId } });
    return { deleted: true };
  }

  // === Attempts ===

  async startAttempt(lessonId: string, userId: string) {
    const lesson = await this.prisma.lesson.findUnique({ where: { id: lessonId } });
    if (!lesson) throw new NotFoundException('Lección no encontrada');

    if (!lesson.allowRetake) {
      const existing = await this.prisma.lessonAttempt.findUnique({
        where: { lessonId_userId: { lessonId, userId } },
      });
      if (existing) {
        throw new BadRequestException('Ya completaste esta lección y no permite reintento');
      }
    } else {
      const count = await this.prisma.lessonAttempt.count({
        where: { lessonId, userId },
      });
      if (count >= lesson.maxAttempts) {
        throw new BadRequestException(`Máximo ${lesson.maxAttempts} intentos alcanzado`);
      }
    }

    return this.prisma.lessonAttempt.upsert({
      where: { lessonId_userId: { lessonId, userId } },
      update: { startedAt: new Date(), completedAt: null, score: null, passed: null },
      create: { lessonId, userId },
    });
  }

  /**
   * Procesa la respuesta del estudiante en una página y devuelve la siguiente.
   */
  async answerPage(
    lessonId: string,
    pageId: string,
    userAnswer: string,
    userId: string,
  ) {
    const page = await this.prisma.lessonPage.findUnique({
      where: { id: pageId },
      include: { answers: true, lesson: true },
    });
    if (!page || page.lessonId !== lessonId) {
      throw new NotFoundException('Página no encontrada');
    }

    // Buscar respuesta correcta
    const matchedAnswer = page.answers.find(
      (a) => a.answerText.trim().toLowerCase() === userAnswer.trim().toLowerCase(),
    );

    let score = 0;
    let feedback: string | null = null;
    let nextPageId: string | null = null;

    if (matchedAnswer) {
      score = matchedAnswer.score;
      feedback = matchedAnswer.feedback;
      nextPageId = matchedAnswer.jumpToPageId;
    }

    // Si no hay respuesta coincidente y la página tiene respuestas configuradas,
    // permanecer en la misma página (forcing the student to retry)
    if (!matchedAnswer && page.answers.length > 0) {
      return {
        correct: false,
        score: 0,
        feedback: 'Respuesta incorrecta. Inténtalo de nuevo.',
        nextPageId: pageId,
        lessonComplete: false,
      };
    }

    // Determinar siguiente página
    if (!nextPageId) {
      // Avanzar a la siguiente página en orden
      const nextPage = await this.prisma.lessonPage.findFirst({
        where: { lessonId, position: { gt: page.position } },
        orderBy: { position: 'asc' },
      });
      nextPageId = nextPage?.id || null;
    }

    const lessonComplete = !nextPageId;

    if (lessonComplete) {
      // Acumular score y completar
      const attempt = await this.prisma.lessonAttempt.upsert({
        where: { lessonId_userId: { lessonId, userId } },
        update: {},
        create: { lessonId, userId },
      });

      // Aquí podrías acumular más, pero simplificamos
      const totalScore = score; // En un caso real acumularíamos
      const passed = page.lesson.passingScore
        ? totalScore >= page.lesson.passingScore
        : null;

      await this.prisma.lessonAttempt.update({
        where: { id: attempt.id },
        data: {
          completedAt: new Date(),
          score: totalScore,
          passed,
        },
      });
    }

    return {
      correct: !!matchedAnswer,
      score,
      feedback,
      nextPageId,
      lessonComplete,
    };
  }

  async getMyAttempts(lessonId: string, userId: string) {
    return this.prisma.lessonAttempt.findMany({
      where: { lessonId, userId },
      orderBy: { startedAt: 'desc' },
    });
  }
}
