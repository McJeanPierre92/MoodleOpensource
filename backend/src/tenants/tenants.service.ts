import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateOrganizationDto,
  UpdateOrganizationDto,
} from './dto/create-organization.dto';

@Injectable()
export class TenantsService {
  constructor(private prisma: PrismaService) {}

  async list() {
    return this.prisma.organization.findMany({
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const org = await this.prisma.organization.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Organización no encontrada');
    return org;
  }

  async create(dto: CreateOrganizationDto) {
    const existing = await this.prisma.organization.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException('Ya existe una organización con ese slug');
    }
    return this.prisma.organization.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        domain: dto.domain,
      },
    });
  }

  async update(id: string, dto: UpdateOrganizationDto) {
    await this.findById(id);
    const data: any = { ...dto };
    return this.prisma.organization.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    const org = await this.findById(id);
    // No permitir eliminar si tiene usuarios
    const userCount = await this.prisma.organizationMembership.count({
      where: { organizationId: id },
    });
    if (userCount > 0) {
      throw new BadRequestException(
        'No se puede eliminar una organización con miembros',
      );
    }
    await this.prisma.organization.delete({ where: { id: org.id } });
    return { deleted: true };
  }
}
