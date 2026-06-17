import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SectionsService {
  constructor(private prisma: PrismaService) {}

  async listByCourse(courseId: string) {
    return this.prisma.courseSection.findMany({
      where: { courseId },
      orderBy: { position: 'asc' },
      include: {
        activities: {
          orderBy: { position: 'asc' },
          include: {
            _count: { select: { completions: true } },
          },
        },
      },
    });
  }

  async findById(id: string) {
    const section = await this.prisma.courseSection.findUnique({
      where: { id },
      include: { activities: { orderBy: { position: 'asc' } } },
    });
    if (!section) throw new NotFoundException('Sección no encontrada');
    return section;
  }

  async create(courseId: string, dto: { title: string; summary?: string; isVisible?: boolean }) {
    const course = await this.prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Curso no encontrado');

    const lastPosition = await this.prisma.courseSection.aggregate({
      where: { courseId },
      _max: { position: true },
    });
    const nextPos = (lastPosition._max.position ?? -1) + 1;

    return this.prisma.courseSection.create({
      data: {
        courseId,
        title: dto.title,
        summary: dto.summary,
        isVisible: dto.isVisible ?? true,
        position: nextPos,
      },
    });
  }

  async update(id: string, dto: { title?: string; summary?: string; isVisible?: boolean }) {
    await this.findById(id);
    return this.prisma.courseSection.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const section = await this.findById(id);
    if (section.activities.length > 0) {
      throw new BadRequestException(
        `No se puede eliminar: la sección tiene ${section.activities.length} actividades`,
      );
    }
    await this.prisma.courseSection.delete({ where: { id } });
    return { deleted: true };
  }

  async reorder(courseId: string, orderedIds: string[]) {
    // Validar que todas las secciones pertenecen al curso
    const sections = await this.prisma.courseSection.findMany({
      where: { courseId },
      select: { id: true },
    });
    const validIds = new Set(sections.map((s) => s.id));
    if (orderedIds.some((id) => !validIds.has(id))) {
      throw new BadRequestException('IDs de sección inválidos');
    }
    if (orderedIds.length !== sections.length) {
      throw new BadRequestException('Faltan secciones en el reorden');
    }

    await this.prisma.$transaction(
      orderedIds.map((id, idx) =>
        this.prisma.courseSection.update({
          where: { id },
          data: { position: idx },
        }),
      ),
    );
    return { reordered: true };
  }
}
