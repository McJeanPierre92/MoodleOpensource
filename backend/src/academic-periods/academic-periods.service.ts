import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AcademicPeriodsService {
  constructor(private prisma: PrismaService) {}

  async list(organizationId: string) {
    return this.prisma.academicPeriod.findMany({
      where: { organizationId },
      orderBy: { startDate: 'desc' },
      include: { _count: { select: { courses: true } } },
    });
  }

  async findById(id: string) {
    const p = await this.prisma.academicPeriod.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Período no encontrado');
    return p;
  }

  async create(
    organizationId: string,
    dto: { name: string; startDate: string; endDate: string; isActive?: boolean },
  ) {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (start >= end) {
      throw new BadRequestException('startDate debe ser anterior a endDate');
    }
    return this.prisma.academicPeriod.create({
      data: {
        organizationId,
        name: dto.name,
        startDate: start,
        endDate: end,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async update(
    id: string,
    dto: { name?: string; startDate?: string; endDate?: string; isActive?: boolean },
  ) {
    await this.findById(id);
    const data: any = { ...dto };
    if (dto.startDate) data.startDate = new Date(dto.startDate);
    if (dto.endDate) data.endDate = new Date(dto.endDate);
    return this.prisma.academicPeriod.update({ where: { id }, data });
  }

  async remove(id: string) {
    const period = await this.findById(id);
    const courseCount = await this.prisma.course.count({
      where: { academicPeriodId: id },
    });
    if (courseCount > 0) {
      throw new BadRequestException(
        `No se puede eliminar: tiene ${courseCount} cursos`,
      );
    }
    await this.prisma.academicPeriod.delete({ where: { id: period.id } });
    return { deleted: true };
  }
}
