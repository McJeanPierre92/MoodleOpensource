import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';
import {
  LMS_EVENTS,
  SubmissionGradedPayload,
  QuizAttemptCompletedPayload,
  ForumPostCreatedPayload,
  EnrollmentCreatedPayload,
} from '../events/lms-events';
import { NotificationType } from '@prisma/client';

@Injectable()
export class NotificationEventsListener {
  constructor(
    private notificationsService: NotificationsService,
    private prisma: PrismaService,
  ) {}

  @OnEvent(LMS_EVENTS.SUBMISSION_GRADED)
  async handleSubmissionGraded(payload: SubmissionGradedPayload) {
    await this.notificationsService.create({
      organizationId: (await this.getOrgFromCourse(payload.courseId)),
      userId: payload.userId,
      title: 'Tarea calificada',
      body: `Has recibido una calificación de ${payload.grade}/${payload.maxGrade}`,
      type: NotificationType.GRADE_POSTED,
      link: `/courses/${payload.courseId}/assignments/${payload.activityId}`,
      metadata: { submissionId: payload.submissionId, grade: payload.grade },
    });
  }

  @OnEvent(LMS_EVENTS.QUIZ_ATTEMPT_COMPLETED)
  async handleQuizAttemptCompleted(payload: QuizAttemptCompletedPayload) {
    if (payload.needsManualGrading) return;

    await this.notificationsService.create({
      organizationId: (await this.getOrgFromCourse(payload.courseId)),
      userId: payload.userId,
      title: 'Quiz finalizado',
      body: `Has obtenido ${payload.score.toFixed(2)}/10 en el quiz`,
      type: NotificationType.GRADE_POSTED,
      link: `/courses/${payload.courseId}/quizzes/${payload.activityId}`,
      metadata: { attemptId: payload.attemptId, score: payload.score },
    });
  }

  @OnEvent(LMS_EVENTS.FORUM_POST_CREATED)
  async handleForumPostCreated(payload: ForumPostCreatedPayload) {
    const subscribers = await this.prisma.forumSubscription.findMany({
      where: {
        forumId: payload.forumId,
        userId: { not: payload.authorId },
      },
    });

    for (const sub of subscribers) {
      await this.notificationsService.create({
        organizationId: (await this.getOrgFromCourse(payload.courseId)),
        userId: sub.userId,
        title: payload.isReply ? 'Nueva respuesta en el foro' : 'Nueva discusión',
        body: payload.isReply ? 'Alguien ha publicado en una discusión que sigues' : 'Se ha creado una nueva discusión',
        type: NotificationType.FORUM_REPLY,
        link: `/courses/${payload.courseId}/forums/${payload.activityId}/discussions/${payload.discussionId}`,
        metadata: { postId: payload.postId, discussionId: payload.discussionId },
      });
    }
  }

  @OnEvent(LMS_EVENTS.ENROLLMENT_CREATED)
  async handleEnrollmentCreated(payload: EnrollmentCreatedPayload) {
    await this.notificationsService.create({
      organizationId: (await this.getOrgFromCourse(payload.courseId)),
      userId: payload.userId,
      title: 'Matriculación confirmada',
      body: `Has sido matriculado en un curso como ${payload.role}`,
      type: NotificationType.ENROLLMENT,
      link: `/courses/${payload.courseId}`,
      metadata: { courseId: payload.courseId, role: payload.role },
    });
  }

  private async getOrgFromCourse(courseId: string): Promise<string> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { organizationId: true },
    });
    return course?.organizationId || '';
  }
}
