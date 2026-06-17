import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  GradeCalculatorService,
  GradebookResult,
} from './grade-calculator.service';
import { GradeAggregation } from '@prisma/client';

@Injectable()
export class GradebookService {
  constructor(
    private prisma: PrismaService,
    private calculator: GradeCalculatorService,
  ) {}

  // === Grade Categories ===

  async listCategories(courseId: string) {
    return this.prisma.gradeCategory.findMany({
      where: { courseId },
      orderBy: { position: 'asc' },
      include: { _count: { select: { items: true, children: true } } },
    });
  }

  async createCategory(courseId: string, dto: {
    name: string;
    parentId?: string;
    weight?: number;
    aggregation?: GradeAggregation;
    dropLowest?: number;
  }) {
    if (dto.parentId) {
      const parent = await this.prisma.gradeCategory.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent || parent.courseId !== courseId) {
        throw new BadRequestException('Categoría padre inválida');
      }
    }
    return this.prisma.gradeCategory.create({
      data: {
        courseId,
        parentId: dto.parentId,
        name: dto.name,
        weight: dto.weight ?? 1.0,
        aggregation: dto.aggregation ?? GradeAggregation.WEIGHTED_MEAN,
        dropLowest: dto.dropLowest ?? 0,
      },
    });
  }

  async updateCategory(id: string, dto: any) {
    return this.prisma.gradeCategory.update({ where: { id }, data: dto });
  }

  async deleteCategory(id: string) {
    await this.prisma.gradeCategory.delete({ where: { id } });
    return { deleted: true };
  }

  // === Grade Items ===

  async listItems(courseId: string) {
    return this.prisma.gradeItem.findMany({
      where: { courseId },
      orderBy: { position: 'asc' },
      include: {
        category: { select: { id: true, name: true } },
        activity: { select: { id: true, title: true, type: true } },
      },
    });
  }

  async createItem(courseId: string, dto: {
    name: string;
    categoryId?: string;
    activityId?: string;
    maxGrade?: number;
    weight?: number;
    aggregation?: GradeAggregation;
  }) {
    if (dto.activityId) {
      const existing = await this.prisma.gradeItem.findFirst({
        where: { activityId: dto.activityId },
      });
      if (existing) {
        throw new BadRequestException(
          'Ya existe un GradeItem para esta actividad',
        );
      }
    }
    return this.prisma.gradeItem.create({
      data: {
        courseId,
        name: dto.name,
        categoryId: dto.categoryId,
        activityId: dto.activityId,
        maxGrade: dto.maxGrade ?? 10.0,
        weight: dto.weight ?? 1.0,
        aggregation: dto.aggregation ?? GradeAggregation.NATURAL,
      },
    });
  }

  async updateItem(id: string, dto: any) {
    return this.prisma.gradeItem.update({ where: { id }, data: dto });
  }

  async deleteItem(id: string) {
    await this.prisma.gradeItem.delete({ where: { id } });
    return { deleted: true };
  }

  // === Grades ===

  async getStudentGrade(userId: string, gradeItemId: string) {
    return this.prisma.grade.findUnique({
      where: { gradeItemId_userId: { gradeItemId, userId } },
    });
  }

  async overrideGrade(
    gradeId: string,
    overriderId: string,
    dto: { finalGrade: number; feedback?: string },
  ) {
    const grade = await this.prisma.grade.findUnique({
      where: { id: gradeId },
    });
    if (!grade) throw new NotFoundException('Calificación no encontrada');

    return this.prisma.grade.update({
      where: { id: gradeId },
      data: {
        finalGrade: dto.finalGrade,
        feedback: dto.feedback,
        isOverridden: true,
        overriddenBy: overriderId,
        overriddenAt: new Date(),
      },
    });
  }

  /**
   * Construye el árbol de categorías + ítems y calcula el gradebook de un estudiante.
   */
  async calculateForStudent(
    courseId: string,
    userId: string,
  ): Promise<GradebookResult> {
    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
    });
    if (!course) throw new NotFoundException('Curso no encontrado');

    const categories = await this.prisma.gradeCategory.findMany({
      where: { courseId },
      include: {
        items: true,
        children: { include: { items: true, children: true } },
      },
    });

    const items = await this.prisma.gradeItem.findMany({
      where: { courseId },
    });
    const grades = await this.prisma.grade.findMany({
      where: {
        userId,
        gradeItem: { courseId },
      },
    });

    const itemMap = new Map(items.map((i) => [i.id, i]));
    const itemNames = new Map(items.map((i) => [i.id, i.name]));
    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
    const gradeMap = new Map(grades.map((g) => [g.gradeItemId, g]));

    const buildTree = (cats: any[]): any[] =>
      cats
        .filter((c) => !c.parentId)
        .map((c) => ({
          id: c.id,
          name: c.name,
          weight: c.weight,
          aggregation: c.aggregation,
          dropLowest: c.dropLowest,
          items: (c.items as any[]).map((it) => {
            const g = gradeMap.get(it.id);
            return {
              gradeItemId: it.id,
              categoryId: it.categoryId,
              maxGrade: it.maxGrade,
              weight: it.weight,
              aggregation: it.aggregation,
              dropLowest: 0,
              studentRawGrade: g?.rawGrade ?? null,
              isOverridden: g?.isOverridden ?? false,
              overrideGrade: g?.finalGrade ?? null,
            };
          }),
          children: buildTree(c.children || []),
        }));

    const tree = buildTree(categories);

    return this.calculator.calculate(tree, 10, itemNames, categoryNames);
  }

  /**
   * Recalcula y persiste las notas finales del curso para todos los estudiantes.
   */
  async recalculateCourseGrades(courseId: string) {
    const students = await this.prisma.enrollment.findMany({
      where: { courseId, role: 'STUDENT', status: 'ACTIVE' },
      select: { userId: true },
    });

    const courseRootItem = await this.prisma.gradeItem.findFirst({
      where: { courseId, activityId: null, name: 'Final' },
    });

    for (const { userId } of students) {
      const result = await this.calculateForStudent(courseId, userId);
      if (!courseRootItem) continue;
      await this.prisma.grade.upsert({
        where: {
          gradeItemId_userId: { gradeItemId: courseRootItem.id, userId },
        },
        create: {
          gradeItemId: courseRootItem.id,
          userId,
          finalGrade: result.finalGrade,
        },
        update: { finalGrade: result.finalGrade },
      });
    }
  }
}
