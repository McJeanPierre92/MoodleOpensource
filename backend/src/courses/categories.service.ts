import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/create-category.dto';

export interface CategoryNode {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  position: number;
  isVisible: boolean;
  children: CategoryNode[];
  coursesCount: number;
}

@Injectable()
export class CategoriesService {
  constructor(private prisma: PrismaService) {}

  async list(organizationId: string) {
    return this.prisma.courseCategory.findMany({
      where: { organizationId },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { courses: true, children: true } } },
    });
  }

  async tree(organizationId: string): Promise<CategoryNode[]> {
    const flat = await this.prisma.courseCategory.findMany({
      where: { organizationId },
      orderBy: [{ position: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { courses: true } } },
    });

    const byId = new Map<string, CategoryNode>();
    flat.forEach((c) =>
      byId.set(c.id, {
        id: c.id,
        name: c.name,
        description: c.description,
        parentId: c.parentId,
        position: c.position,
        isVisible: c.isVisible,
        children: [],
        coursesCount: c._count.courses,
      }),
    );

    const roots: CategoryNode[] = [];
    byId.forEach((node) => {
      if (node.parentId && byId.has(node.parentId)) {
        byId.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    });

    return roots;
  }

  async findById(id: string) {
    const cat = await this.prisma.courseCategory.findUnique({
      where: { id },
      include: { _count: { select: { courses: true, children: true } } },
    });
    if (!cat) throw new NotFoundException('Categoría no encontrada');
    return cat;
  }

  async create(organizationId: string, dto: CreateCategoryDto) {
    if (dto.parentId) {
      const parent = await this.prisma.courseCategory.findUnique({
        where: { id: dto.parentId },
      });
      if (!parent) {
        throw new BadRequestException(
          `Categoría padre ${dto.parentId} no existe`,
        );
      }
      if (parent.organizationId !== organizationId) {
        throw new BadRequestException(
          'La categoría padre pertenece a otra organización',
        );
      }
    }

    return this.prisma.courseCategory.create({
      data: {
        organizationId,
        name: dto.name,
        description: dto.description,
        parentId: dto.parentId,
        position: dto.position ?? 0,
        isVisible: dto.isVisible ?? true,
      },
    });
  }

  async update(id: string, dto: UpdateCategoryDto) {
    await this.findById(id);

    if (dto.parentId === id) {
      throw new BadRequestException('Una categoría no puede ser su propio padre');
    }

    return this.prisma.courseCategory.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: string) {
    const cat = await this.findById(id);
    if (cat._count.courses > 0) {
      throw new ConflictException(
        `No se puede eliminar: tiene ${cat._count.courses} cursos`,
      );
    }
    if (cat._count.children > 0) {
      throw new ConflictException(
        `No se puede eliminar: tiene ${cat._count.children} subcategorías`,
      );
    }
    await this.prisma.courseCategory.delete({ where: { id } });
    return { deleted: true };
  }
}
