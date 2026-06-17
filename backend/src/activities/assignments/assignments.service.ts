import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SubmissionStatus } from '@prisma/client';

@Injectable()
export class AssignmentsService {
  constructor(private prisma: PrismaService) {}

  async findByActivityId(activityId: string) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { activityId },
      include: {
        activity: true,
        _count: { select: { submissions: true } },
      },
    });
    if (!assignment) throw new NotFoundException('Tarea no encontrada');
    return assignment;
  }

  async create(activityId: string, dto: {
    dueDate: string;
    cutOffDate?: string;
    allowLateSubmissions?: boolean;
    maxGrade?: number;
    submissionTypes?: string[];
    maxFiles?: number;
    maxFileSizeMb?: number;
    instructions?: string;
  }) {
    const activity = await this.prisma.activity.findUnique({ where: { id: activityId } });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (activity.type !== 'ASSIGNMENT') {
      throw new BadRequestException('La actividad no es de tipo ASSIGNMENT');
    }

    return this.prisma.assignment.create({
      data: {
        activityId,
        dueDate: new Date(dto.dueDate),
        cutOffDate: dto.cutOffDate ? new Date(dto.cutOffDate) : null,
        allowLateSubmissions: dto.allowLateSubmissions ?? false,
        maxGrade: dto.maxGrade ?? 10.0,
        submissionTypes: dto.submissionTypes ?? ['file'],
        maxFiles: dto.maxFiles ?? 5,
        maxFileSizeMb: dto.maxFileSizeMb ?? 50,
        instructions: dto.instructions,
      },
    });
  }

  async update(activityId: string, dto: {
    dueDate?: string;
    cutOffDate?: string | null;
    allowLateSubmissions?: boolean;
    maxGrade?: number;
    submissionTypes?: string[];
    maxFiles?: number;
    maxFileSizeMb?: number;
    instructions?: string;
  }) {
    await this.findByActivityId(activityId);
    const data: any = { ...dto };
    if (dto.dueDate) data.dueDate = new Date(dto.dueDate);
    if (dto.cutOffDate !== undefined) {
      data.cutOffDate = dto.cutOffDate ? new Date(dto.cutOffDate) : null;
    }
    return this.prisma.assignment.update({ where: { activityId }, data });
  }
}
