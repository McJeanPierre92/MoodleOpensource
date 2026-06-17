import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { LMS_EVENTS, SubmissionGradedPayload, QuizAttemptCompletedPayload } from '../events/lms-events';
import { PrismaService } from '../prisma/prisma.service';
import { GradebookService } from './gradebook.service';

@Injectable()
export class GradebookEventsListener {
  constructor(
    private prisma: PrismaService,
    private gradebookService: GradebookService,
  ) {}

  @OnEvent(LMS_EVENTS.SUBMISSION_GRADED)
  async handleSubmissionGraded(payload: SubmissionGradedPayload) {
    const gradeItem = await this.prisma.gradeItem.findFirst({
      where: { activityId: payload.activityId },
    });
    if (!gradeItem) return;

    await this.prisma.grade.upsert({
      where: {
        gradeItemId_userId: {
          gradeItemId: gradeItem.id,
          userId: payload.userId,
        },
      },
      create: {
        gradeItemId: gradeItem.id,
        userId: payload.userId,
        rawGrade: payload.grade,
        finalGrade: payload.grade,
        graderId: payload.graderId,
      },
      update: {
        rawGrade: payload.grade,
        finalGrade: payload.grade,
        graderId: payload.graderId,
        gradedAt: new Date(),
      },
    });

    await this.gradebookService.recalculateCourseGrades(payload.courseId);
  }

  @OnEvent(LMS_EVENTS.QUIZ_ATTEMPT_COMPLETED)
  async handleQuizAttemptCompleted(payload: QuizAttemptCompletedPayload) {
    if (payload.needsManualGrading) return;

    const gradeItem = await this.prisma.gradeItem.findFirst({
      where: { activityId: payload.activityId },
    });
    if (!gradeItem) return;

    await this.prisma.grade.upsert({
      where: {
        gradeItemId_userId: {
          gradeItemId: gradeItem.id,
          userId: payload.userId,
        },
      },
      create: {
        gradeItemId: gradeItem.id,
        userId: payload.userId,
        rawGrade: payload.score,
        finalGrade: payload.score,
      },
      update: {
        rawGrade: payload.score,
        finalGrade: payload.score,
        gradedAt: new Date(),
      },
    });

    await this.gradebookService.recalculateCourseGrades(payload.courseId);
  }
}
