import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentRole, EnrollmentStatus } from '@prisma/client';

@Injectable()
export class EnrollmentsService {
  constructor(private prisma: PrismaService) {}

  async listByCourse(courseId: string) {
    return this.prisma.enrollment.findMany({
      where: { courseId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
            status: true,
          },
        },
      },
      orderBy: [{ role: 'asc' }, { enrolledAt: 'asc' }],
    });
  }

  async enroll(
    courseId: string,
    userId: string,
    role: EnrollmentRole = EnrollmentRole.STUDENT,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const existing = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (existing) {
      throw new ConflictException('El usuario ya está matriculado en este curso');
    }

    if (course.maxStudents && role === EnrollmentRole.STUDENT) {
      const count = await this.prisma.enrollment.count({
        where: { courseId, role: 'STUDENT', status: 'ACTIVE' },
      });
      if (count >= course.maxStudents) {
        throw new BadRequestException(
          `El curso ya alcanzó el máximo de ${course.maxStudents} estudiantes`,
        );
      }
    }

    // Verificar fechas de matrícula
    const now = new Date();
    if (course.enrollmentStart && now < course.enrollmentStart) {
      throw new BadRequestException('El período de matrícula aún no abre');
    }
    if (course.enrollmentEnd && now > course.enrollmentEnd) {
      throw new BadRequestException('El período de matrícula ya cerró');
    }

    return this.prisma.enrollment.create({
      data: {
        courseId,
        userId,
        role,
        status: EnrollmentStatus.ACTIVE,
      },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        course: { select: { id: true, fullName: true, shortName: true } },
      },
    });
  }

  async unenroll(courseId: string, userId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment) {
      throw new NotFoundException('Matrícula no encontrada');
    }
    await this.prisma.enrollment.delete({
      where: { userId_courseId: { userId, courseId } },
    });
    return { removed: true };
  }

  async update(
    courseId: string,
    userId: string,
    data: { role?: EnrollmentRole; status?: EnrollmentStatus },
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId } },
    });
    if (!enrollment) {
      throw new NotFoundException('Matrícula no encontrada');
    }

    const updateData: any = { ...data };
    if (data.status === EnrollmentStatus.COMPLETED && !enrollment.completedAt) {
      updateData.completedAt = new Date();
    }
    if (data.status === EnrollmentStatus.DROPPED && !enrollment.droppedAt) {
      updateData.droppedAt = new Date();
    }

    return this.prisma.enrollment.update({
      where: { userId_courseId: { userId, courseId } },
      data: updateData,
    });
  }
}
