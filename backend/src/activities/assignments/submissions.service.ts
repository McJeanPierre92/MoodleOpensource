import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_EVENTS, SubmissionGradedPayload } from '../../events/lms-events';
import { SubmissionStatus } from '@prisma/client';

@Injectable()
export class SubmissionsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
  ) {}

  async listByAssignment(assignmentId: string) {
    return this.prisma.assignmentSubmission.findMany({
      where: { assignmentId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true },
        },
        files: { include: { file: true } },
      },
      orderBy: [{ status: 'asc' }, { submittedAt: 'desc' }],
    });
  }

  async getMySubmission(assignmentId: string, userId: string) {
    return this.prisma.assignmentSubmission.findUnique({
      where: { assignmentId_userId: { assignmentId, userId } },
      include: { files: { include: { file: true } } },
    });
  }

  async getById(id: string) {
    const sub = await this.prisma.assignmentSubmission.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        assignment: { include: { activity: true } },
        files: { include: { file: true } },
        grader: { select: { id: true, firstName: true, lastName: true } },
      },
    });
    if (!sub) throw new NotFoundException('Entrega no encontrada');
    return sub;
  }

  async submit(
    assignmentId: string,
    userId: string,
    dto: { contentText?: string; fileIds?: string[] },
  ) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { activity: true },
    });
    if (!assignment) throw new NotFoundException('Tarea no encontrada');

    // Validar fechas
    const now = new Date();
    if (assignment.dueDate && now > assignment.dueDate) {
      if (assignment.cutOffDate && now > assignment.cutOffDate) {
        throw new BadRequestException('La fecha de entrega ya cerró');
      }
      if (!assignment.allowLateSubmissions) {
        throw new BadRequestException('No se permiten entregas tardías');
      }
    }

    // Validar submissionTypes
    const types = assignment.submissionTypes as string[];
    if (types.includes('text') && !dto.contentText) {
      throw new BadRequestException('Esta tarea requiere texto en línea');
    }
    if (types.includes('file') && (!dto.fileIds || dto.fileIds.length === 0)) {
      throw new BadRequestException('Esta tarea requiere al menos un archivo');
    }

    if (dto.fileIds && dto.fileIds.length > assignment.maxFiles) {
      throw new BadRequestException(
        `Máximo ${assignment.maxFiles} archivos permitidos`,
      );
    }

    // Validar que los archivos pertenecen al usuario
    if (dto.fileIds?.length) {
      const files = await this.prisma.file.findMany({
        where: { id: { in: dto.fileIds }, uploadedById: userId },
      });
      if (files.length !== dto.fileIds.length) {
        throw new BadRequestException('Uno o más archivos no te pertenecen');
      }
    }

    const isLate = assignment.dueDate && now > assignment.dueDate;

    const submission = await this.prisma.assignmentSubmission.upsert({
      where: { assignmentId_userId: { assignmentId, userId } },
      update: {
        contentText: dto.contentText,
        status: SubmissionStatus.SUBMITTED,
        submittedAt: new Date(),
      },
      create: {
        assignmentId,
        userId,
        contentText: dto.contentText,
        status: SubmissionStatus.SUBMITTED,
        submittedAt: new Date(),
      },
    });

    // Adjuntar archivos
    if (dto.fileIds?.length) {
      await this.prisma.submissionFile.deleteMany({ where: { submissionId: submission.id } });
      await this.prisma.submissionFile.createMany({
        data: dto.fileIds.map((fileId) => ({
          submissionId: submission.id,
          fileId,
        })),
      });
    }

    // Evento: submission.created
    this.eventEmitter.emit(LMS_EVENTS.SUBMISSION_CREATED, {
      submissionId: submission.id,
      assignmentId,
      activityId: assignment.activityId,
      userId,
      courseId: assignment.activity.courseId,
      isLate: isLate || false,
    });

    return this.getById(submission.id);
  }

  async grade(
    submissionId: string,
    graderId: string,
    dto: { grade: number; feedback?: string; feedbackFileIds?: string[] },
  ) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
      include: { assignment: { include: { activity: true } } },
    });
    if (!submission) throw new NotFoundException('Entrega no encontrada');

    if (dto.grade < 0 || dto.grade > submission.assignment.maxGrade) {
      throw new BadRequestException(
        `La nota debe estar entre 0 y ${submission.assignment.maxGrade}`,
      );
    }

    const updated = await this.prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        grade: dto.grade,
        feedback: dto.feedback,
        feedbackFiles: dto.feedbackFileIds || [],
        status: SubmissionStatus.GRADED,
        gradedAt: new Date(),
        graderId,
      },
    });

    // Evento: submission.graded → actualiza gradebook y notifica
    const payload: SubmissionGradedPayload = {
      submissionId,
      assignmentId: submission.assignmentId,
      activityId: submission.assignment.activityId,
      userId: submission.userId,
      graderId,
      grade: dto.grade,
      maxGrade: submission.assignment.maxGrade,
      courseId: submission.assignment.activity.courseId,
    };
    this.eventEmitter.emit(LMS_EVENTS.SUBMISSION_GRADED, payload);

    return this.getById(submissionId);
  }

  async return(submissionId: string, _graderId: string) {
    const submission = await this.prisma.assignmentSubmission.findUnique({
      where: { id: submissionId },
    });
    if (!submission) throw new NotFoundException('Entrega no encontrada');

    const updated = await this.prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: { status: SubmissionStatus.RETURNED },
    });

    this.eventEmitter.emit(LMS_EVENTS.SUBMISSION_RETURNED, {
      submissionId,
      assignmentId: submission.assignmentId,
      userId: submission.userId,
    });

    return this.getById(submissionId);
  }
}
