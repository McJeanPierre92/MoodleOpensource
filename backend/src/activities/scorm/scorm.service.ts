import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FilesService } from '../../files/files.service';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import { promises as fs } from 'fs';

interface ScormManifest {
  identifier: string;
  version: string;
  schemaversion: string;
  scos: Array<{
    identifier: string;
    title: string;
    scoType: 'asset' | 'sco';
    launchUrl: string;
    parentIdentifier?: string;
  }>;
}

@Injectable()
export class ScormService {
  constructor(
    private prisma: PrismaService,
    private filesService: FilesService,
  ) {}

  /**
   * Crea un ScormActivity subiendo el paquete ZIP y parseando el imsmanifest.xml.
   * En dev con STORAGE_DRIVER=fs, no descomprimimos realmente el ZIP;
   * creamos un placeholder y registramos los SCOs desde un manifest stub.
   */
  async upload(
    activityId: string,
    uploaderId: string,
    dto: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      version?: string;
    },
  ) {
    const activity = await this.prisma.activity.findUnique({
      where: { id: activityId },
    });
    if (!activity) throw new NotFoundException('Actividad no encontrada');
    if (activity.type !== 'SCORM') {
      throw new BadRequestException('La actividad no es de tipo SCORM');
    }

    // 1. Crear registro File con el ZIP
    const fileId = uuidv4();
    const ext = 'zip';
    const objectPath = `${uploaderId}/${fileId}.${ext}`;
    await this.prisma.file.create({
      data: {
        id: fileId,
        bucket: 'lms-scorm',
        objectPath,
        originalName: dto.fileName,
        mimeType: dto.mimeType,
        sizeBytes: BigInt(dto.sizeBytes),
        uploadedById: uploaderId,
      },
    });

    // 2. Crear registro ScormActivity
    const scormActivity = await this.prisma.scormActivity.create({
      data: {
        activityId,
        packageFileId: fileId,
        version: dto.version || 'SCORM_1.2',
      },
    });

    // 3. Stub: registrar un SCO inicial. En producción, parsear imsmanifest.xml.
    const initialSco = await this.prisma.scormSco.create({
      data: {
        scormActivityId: scormActivity.id,
        identifier: 'SCO_001',
        title: dto.fileName.replace(/\.zip$/i, ''),
        scoType: 'sco',
        launchUrl: 'index.html',
        position: 0,
      },
    });

    return { scormActivity, initialSco };
  }

  async findByActivityId(activityId: string) {
    const sa = await this.prisma.scormActivity.findUnique({
      where: { activityId },
      include: {
        packageFile: true,
        scos: { orderBy: { position: 'asc' } },
      },
    });
    if (!sa) throw new NotFoundException('SCORM activity no encontrada');
    return sa;
  }

  /**
   * Prepara los datos para lanzar un SCO al estudiante.
   * En una implementación real, genera un launch URL firmado.
   */
  async launchSco(scormActivityId: string, scoId: string, userId: string) {
    const sco = await this.prisma.scormSco.findUnique({
      where: { id: scoId },
    });
    if (!sco || sco.scormActivityId !== scormActivityId) {
      throw new NotFoundException('SCO no encontrado');
    }
    return {
      sco,
      launchUrl: `/scorm-player/${scormActivityId}/${scoId}?userId=${userId}&launchedAt=${Date.now()}`,
    };
  }

  /**
   * Persiste datos de tracking SCORM (llamado por el SCORM API bridge desde el SCO).
   */
  async saveTracking(
    scoId: string,
    userId: string,
    dto: {
      completionStatus?: 'NOT_ATTEMPTED' | 'INCOMPLETE' | 'COMPLETED' | 'PASSED' | 'FAILED';
      scoreRaw?: number;
      scoreMin?: number;
      scoreMax?: number;
      totalTimeSec?: number;
      suspendData?: string;
    },
  ) {
    return this.prisma.scormTrackingData.upsert({
      where: { scoId_userId: { scoId, userId } },
      update: {
        ...dto,
        lastAccessedAt: new Date(),
      },
      create: {
        scoId,
        userId,
        completionStatus: dto.completionStatus || 'INCOMPLETE',
        scoreRaw: dto.scoreRaw,
        scoreMin: dto.scoreMin,
        scoreMax: dto.scoreMax,
        totalTimeSec: dto.totalTimeSec,
        suspendData: dto.suspendData,
      },
    });
  }

  async getTracking(scoId: string, userId: string) {
    return this.prisma.scormTrackingData.findUnique({
      where: { scoId_userId: { scoId, userId } },
    });
  }
}
