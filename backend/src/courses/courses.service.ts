import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCourseDto, UpdateCourseDto } from './dto/create-course.dto';

@Injectable()
export class CoursesService {
  constructor(private prisma: PrismaService) {}

  async list(organizationId: string, filter?: { categoryId?: string; isVisible?: boolean }) {
    return this.prisma.course.findMany({
      where: {
        organizationId,
        ...(filter?.categoryId ? { categoryId: filter.categoryId } : {}),
        ...(filter?.isVisible !== undefined ? { isVisible: filter.isVisible } : {}),
      },
      include: {
        category: { select: { id: true, name: true } },
        academicPeriod: { select: { id: true, name: true } },
        _count: {
          select: { enrollments: true, sections: true, activities: true },
        },
      },
      orderBy: [{ fullName: 'asc' }],
    });
  }

  async findById(id: string) {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        category: true,
        academicPeriod: true,
        sections: {
          orderBy: { position: 'asc' },
          include: {
            activities: {
              orderBy: { position: 'asc' },
              include: {
                _count: { select: { completions: true } },
              },
            },
          },
        },
        // activities/sections ahora se cuentan iterando sections; enrollments
        // se queda en raíz para que el frontend muestre el total.
        _count: {
          select: { enrollments: true },
        },
      },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');
    return course;
  }

  async create(organizationId: string, dto: CreateCourseDto) {
    const existing = await this.prisma.course.findUnique({
      where: {
        organizationId_shortName: {
          organizationId,
          shortName: dto.shortName,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Ya existe un curso con el código "${dto.shortName}"`,
      );
    }

    const category = await this.prisma.courseCategory.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category || category.organizationId !== organizationId) {
      throw new BadRequestException('Categoría inválida para esta organización');
    }

    if (dto.academicPeriodId) {
      const period = await this.prisma.academicPeriod.findUnique({
        where: { id: dto.academicPeriodId },
      });
      if (!period || period.organizationId !== organizationId) {
        throw new BadRequestException(
          'Período académico inválido para esta organización',
        );
      }
    }

    return this.prisma.course.create({
      data: {
        organizationId,
        categoryId: dto.categoryId,
        academicPeriodId: dto.academicPeriodId,
        fullName: dto.fullName,
        shortName: dto.shortName,
        summary: dto.summary,
        format: dto.format,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        enrollmentStart: dto.enrollmentStart
          ? new Date(dto.enrollmentStart)
          : null,
        enrollmentEnd: dto.enrollmentEnd ? new Date(dto.enrollmentEnd) : null,
        maxStudents: dto.maxStudents,
        isVisible: dto.isVisible ?? true,
      },
    });
  }

  async update(id: string, dto: UpdateCourseDto) {
    await this.findById(id);
    const data: any = { ...dto };
    if (dto.startDate !== undefined) data.startDate = dto.startDate ? new Date(dto.startDate) : null;
    if (dto.endDate !== undefined) data.endDate = dto.endDate ? new Date(dto.endDate) : null;
    if (dto.enrollmentStart !== undefined) data.enrollmentStart = dto.enrollmentStart ? new Date(dto.enrollmentStart) : null;
    if (dto.enrollmentEnd !== undefined) data.enrollmentEnd = dto.enrollmentEnd ? new Date(dto.enrollmentEnd) : null;
    return this.prisma.course.update({ where: { id }, data });
  }

  async softDelete(id: string) {
    const course = await this.findById(id);
    if (course._count.enrollments > 0) {
      throw new ConflictException(
        'No se puede eliminar: el curso tiene estudiantes matriculados',
      );
    }
    await this.prisma.course.delete({ where: { id } });
    return { deleted: true };
  }

  async listStudents(courseId: string) {
    return this.prisma.enrollment.findMany({
      where: { courseId, role: 'STUDENT', status: 'ACTIVE' },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { enrolledAt: 'asc' },
    });
  }

  async listTeachers(courseId: string) {
    return this.prisma.enrollment.findMany({
      where: {
        courseId,
        role: { in: ['TEACHER', 'TEACHER_ASSISTANT'] },
        status: 'ACTIVE',
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
      },
      orderBy: { enrolledAt: 'asc' },
    });
  }

  async listUserCourses(userId: string) {
    return this.prisma.enrollment.findMany({
      where: { userId, status: 'ACTIVE' },
      include: {
        course: {
          include: {
            category: { select: { id: true, name: true } },
            _count: { select: { enrollments: true, activities: true } },
          },
        },
      },
      orderBy: { enrolledAt: 'desc' },
    });
  }
}
