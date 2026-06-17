import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface GradeBucket {
  range: string;       // "0-2", "2-4", etc.
  count: number;
}

export interface EnrollmentStats {
  courseId: string;
  totalEnrollments: number;
  byRole: Record<string, number>;
  byStatus: Record<string, number>;
  byPeriod: Array<{
    periodId: string;
    periodName: string;
    count: number;
  }>;
}

export interface CompletionStats {
  courseId: string;
  activities: Array<{
    activityId: string;
    activityTitle: string;
    activityType: string;
    totalStudents: number;
    completedCount: number;
    completionRate: number; // 0-1
  }>;
}

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Estadísticas de matrícula: total, por rol, por estado, por período académico.
   */
  async enrollmentStats(courseId: string): Promise<EnrollmentStats> {
    const enrollments = await this.prisma.enrollment.findMany({
      where: { courseId },
      include: { course: { include: { academicPeriod: true } } },
    });

    const byRole: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    const periodMap = new Map<string, { name: string; count: number }>();

    for (const e of enrollments) {
      byRole[e.role] = (byRole[e.role] || 0) + 1;
      byStatus[e.status] = (byStatus[e.status] || 0) + 1;
      if (e.course.academicPeriod) {
        const key = e.course.academicPeriod.id;
        const existing = periodMap.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          periodMap.set(key, {
            name: e.course.academicPeriod.name,
            count: 1,
          });
        }
      }
    }

    return {
      courseId,
      totalEnrollments: enrollments.length,
      byRole,
      byStatus,
      byPeriod: Array.from(periodMap.entries()).map(([id, v]) => ({
        periodId: id,
        periodName: v.name,
        count: v.count,
      })),
    };
  }

  /**
   * Distribución de notas en un curso. Devuelve buckets de 0-2, 2-4, ..., 8-10.
   */
  async gradeDistribution(courseId: string, maxGrade = 10): Promise<{
    courseId: string;
    total: number;
    average: number | null;
    buckets: GradeBucket[];
  }> {
    const grades = await this.prisma.grade.findMany({
      where: {
        gradeItem: { courseId },
        finalGrade: { not: null },
      },
      select: { finalGrade: true },
    });

    const bucketSize = 2;
    const numBuckets = Math.ceil(maxGrade / bucketSize);
    const buckets: GradeBucket[] = Array.from({ length: numBuckets }, (_, i) => ({
      range: `${i * bucketSize}-${(i + 1) * bucketSize}`,
      count: 0,
    }));

    let sum = 0;
    for (const g of grades) {
      const v = g.finalGrade ?? 0;
      sum += v;
      const bucketIdx = Math.min(
        Math.floor(v / bucketSize),
        numBuckets - 1,
      );
      buckets[bucketIdx].count += 1;
    }

    return {
      courseId,
      total: grades.length,
      average: grades.length > 0 ? Math.round((sum / grades.length) * 100) / 100 : null,
      buckets,
    };
  }

  /**
   * Tasa de completitud por actividad: cuántos estudiantes la marcaron como completada.
   */
  async completionRates(courseId: string): Promise<CompletionStats> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        sections: {
          include: {
            activities: true,
          },
        },
        enrollments: { where: { role: 'STUDENT', status: 'ACTIVE' } },
      },
    });
    if (!course) throw new Error('Curso no encontrado');

    const totalStudents = course.enrollments.length;
    const activityIds = course.sections.flatMap((s) => s.activities.map((a) => a.id));

    const completions = await this.prisma.activityCompletion.groupBy({
      by: ['activityId'],
      where: { activityId: { in: activityIds } },
      _count: { activityId: true },
    });

    const completionMap = new Map(
      completions.map((c) => [c.activityId, c._count.activityId]),
    );

    const activities: CompletionStats['activities'] = [];
    for (const section of course.sections) {
      for (const activity of section.activities) {
        const completed = completionMap.get(activity.id) || 0;
        activities.push({
          activityId: activity.id,
          activityTitle: activity.title,
          activityType: activity.type,
          totalStudents,
          completedCount: completed,
          completionRate:
            totalStudents > 0
              ? Math.round((completed / totalStudents) * 100) / 100
              : 0,
        });
      }
    }

    return {
      courseId,
      activities,
    };
  }

  /**
   * Resumen institucional: total de cursos, estudiantes activos, cursos por categoría.
   */
  async institutionalSummary(organizationId: string) {
    const [
      totalCourses,
      activeCourses,
      totalUsers,
      activeEnrollments,
      coursesByCategory,
    ] = await Promise.all([
      this.prisma.course.count({ where: { organizationId } }),
      this.prisma.course.count({ where: { organizationId, isVisible: true } }),
      this.prisma.organizationMembership.count({ where: { organizationId, isActive: true } }),
      this.prisma.enrollment.count({ where: { course: { organizationId }, status: 'ACTIVE' } }),
      this.prisma.course.groupBy({
        by: ['categoryId'],
        where: { organizationId },
        _count: { categoryId: true },
      }),
    ]);

    // Resolver nombres de categorías
    const categoryIds = coursesByCategory.map((c) => c.categoryId);
    const categories = await this.prisma.courseCategory.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const catMap = new Map(categories.map((c) => [c.id, c.name]));

    return {
      totalCourses,
      activeCourses,
      totalUsers,
      activeEnrollments,
      coursesByCategory: coursesByCategory.map((c) => ({
        categoryId: c.categoryId,
        categoryName: catMap.get(c.categoryId) || '(sin nombre)',
        count: c._count.categoryId,
      })),
    };
  }
}
