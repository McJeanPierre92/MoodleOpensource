import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { QuestionAutoGraderService } from './question-auto-grader.service';
import { LMS_EVENTS } from '../../events/lms-events';
import { QuestionType } from '@prisma/client';

@Injectable()
export class QuizzesService {
  constructor(
    private prisma: PrismaService,
    private autoGrader: QuestionAutoGraderService,
    private eventEmitter: EventEmitter2,
  ) {}

  async findByActivityId(activityId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { activityId },
      include: {
        activity: true,
        quizQuestions: {
          orderBy: { position: 'asc' },
          include: { question: { include: { options: true } } },
        },
        _count: { select: { attempts: true } },
      },
    });
    if (!quiz) throw new NotFoundException('Quiz no encontrado');
    return quiz;
  }

  async create(activityId: string, dto: {
    timeLimitMinutes?: number;
    maxAttempts?: number;
    shuffleQuestions?: boolean;
    shuffleAnswers?: boolean;
    gradingMethod?: 'HIGHEST_GRADE' | 'AVERAGE_GRADE' | 'FIRST_ATTEMPT' | 'LAST_ATTEMPT';
    openQuizFrom?: string;
    closeQuizAt?: string;
  }) {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (activity.type !== 'QUIZ') {
      throw new BadRequestException('La actividad no es de tipo QUIZ');
    }
    return this.prisma.quiz.create({
      data: {
        activityId,
        timeLimitMinutes: dto.timeLimitMinutes,
        maxAttempts: dto.maxAttempts ?? 1,
        shuffleQuestions: dto.shuffleQuestions ?? false,
        shuffleAnswers: dto.shuffleAnswers ?? false,
        gradingMethod: dto.gradingMethod ?? 'HIGHEST_GRADE',
        openQuizFrom: dto.openQuizFrom ? new Date(dto.openQuizFrom) : null,
        closeQuizAt: dto.closeQuizAt ? new Date(dto.closeQuizAt) : null,
      },
    });
  }

  async addQuestion(quizId: string, questionId: string, points?: number) {
    const last = await this.prisma.quizQuestion.aggregate({
      where: { quizId },
      _max: { position: true },
    });
    return this.prisma.quizQuestion.create({
      data: {
        quizId,
        questionId,
        position: (last._max.position ?? -1) + 1,
        points,
      },
    });
  }

  async removeQuestion(quizId: string, questionId: string) {
    await this.prisma.quizQuestion.delete({
      where: { quizId_questionId: { quizId, questionId } },
    });
    return { removed: true };
  }

  // === Attempts ===

  async startAttempt(quizId: string, userId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { _count: { select: { quizQuestions: true } } },
    });
    if (!quiz) throw new NotFoundException('Quiz no encontrado');
    if (quiz._count.quizQuestions === 0) {
      throw new BadRequestException(
        'Este quiz no tiene preguntas. Pídele a tu docente que agregue preguntas antes de intentar.',
      );
    }

    const now = new Date();
    if (quiz.openQuizFrom && now < quiz.openQuizFrom) {
      throw new BadRequestException('El quiz aún no abre');
    }
    if (quiz.closeQuizAt && now > quiz.closeQuizAt) {
      throw new BadRequestException('El quiz ya cerró');
    }

    const previousAttempts = await this.prisma.quizAttempt.count({
      where: { quizId, userId },
    });
    if (previousAttempts >= quiz.maxAttempts) {
      throw new BadRequestException(
        `Has alcanzado el máximo de ${quiz.maxAttempts} intentos`,
      );
    }

    return this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId,
        attemptNumber: previousAttempts + 1,
        status: 'IN_PROGRESS',
      },
    });
  }

  async answerQuestion(
    attemptId: string,
    userId: string,
    questionId: string,
    responseData: Record<string, any>,
  ) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt) throw new NotFoundException('Intento no encontrado');
    if (attempt.userId !== userId) throw new ForbiddenException();
    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('El intento ya fue finalizado');
    }

    return this.prisma.quizResponse.upsert({
      where: { attemptId_questionId: { attemptId, questionId } },
      update: { responseData },
      create: { attemptId, questionId, responseData },
    });
  }

  async getCurrentQuestion(attemptId: string, userId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            quizQuestions: {
              orderBy: { position: 'asc' },
              include: { question: { include: { options: { orderBy: { position: 'asc' } } } } },
            },
          },
        },
        responses: true,
      },
    });
    if (!attempt) throw new NotFoundException('Intento no encontrado');
    if (attempt.userId !== userId) throw new ForbiddenException();

    const answered = new Set(attempt.responses.map((r) => r.questionId));
    const next = attempt.quiz.quizQuestions.find(
      (qq) => !answered.has(qq.questionId),
    );
    return next || null;
  }

  async finishAttempt(attemptId: string, userId: string) {
    const attempt = await this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: {
          include: {
            activity: true,
            quizQuestions: {
              include: { question: { include: { options: true } } },
            },
          },
        },
        responses: true,
      },
    });
    if (!attempt) throw new NotFoundException('Intento no encontrado');
    if (attempt.userId !== userId) throw new ForbiddenException();
    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException('El intento ya fue finalizado');
    }

    let totalScore = 0;
    const maxPossible = attempt.quiz.quizQuestions.reduce(
      (sum, qq) => sum + (qq.points ?? qq.question.defaultPoints),
      0,
    );
    let needsManual = false;

    for (const response of attempt.responses) {
      const qq = attempt.quiz.quizQuestions.find(
        (q) => q.questionId === response.questionId,
      );
      if (!qq) continue;

      const result = this.autoGrader.grade({
        question: qq.question,
        responseData: response.responseData as Record<string, any>,
        quizQuestionPoints: qq.points,
      });

      await this.prisma.quizResponse.update({
        where: { id: response.id },
        data: {
          score: result.score,
          isCorrect: result.isCorrect,
          feedback: result.feedback,
          gradedAt: result.needsManualGrading ? null : new Date(),
        },
      });

      totalScore += result.score;
      if (result.needsManualGrading) needsManual = true;
    }

    const normalized = maxPossible > 0 ? (totalScore / maxPossible) * 10 : 0;

    const updated = await this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: {
        finishedAt: new Date(),
        totalScore: normalized,
        status: needsManual ? 'GRADED' : 'COMPLETED',
        timeSpentSec: Math.floor(
          (new Date().getTime() - attempt.startedAt.getTime()) / 1000,
        ),
      },
    });

    // Emitir evento
    this.eventEmitter.emit(LMS_EVENTS.QUIZ_ATTEMPT_COMPLETED, {
      attemptId,
      quizId: attempt.quizId,
      activityId: attempt.quiz.activityId,
      userId,
      score: normalized,
      needsManualGrading: needsManual,
      courseId: attempt.quiz.activity.courseId,
    });

    const full = await this.getAttemptById(attemptId);
    // Enriquecer con campos calculados para conveniencia del frontend
    return {
      ...full,
      maxScore: maxPossible,
      percent: normalized,
      passed: needsManual ? null : normalized >= 6, // 60% como aprobado default
    };
  }

  async getAttemptById(attemptId: string) {
    return this.prisma.quizAttempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: { include: { activity: true } },
        responses: {
          include: {
            question: { include: { options: { orderBy: { position: 'asc' } } } },
          },
        },
      },
    });
  }

  async listMyAttempts(quizId: string, userId: string) {
    return this.prisma.quizAttempt.findMany({
      where: { quizId, userId },
      orderBy: { startedAt: 'desc' },
    });
  }
}
