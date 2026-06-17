import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MinioService } from './storage/minio.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FilesService {
  constructor(
    private prisma: PrismaService,
    private minio: MinioService,
  ) {}

  /**
   * Solicita URL prefirmada para upload. Crea registro PENDING en DB.
   */
  async requestUpload(dto: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    bucket?: string;
    userId: string;
    isPublic?: boolean;
  }) {
    const bucket = dto.bucket || 'lms-files';
    if (dto.sizeBytes > 100 * 1024 * 1024) {
      throw new BadRequestException('Archivo excede 100MB');
    }

    const fileId = uuidv4();
    const ext = dto.fileName.split('.').pop()?.toLowerCase().slice(0, 10) || 'bin';
    const safeExt = /^[a-z0-9]+$/.test(ext) ? ext : 'bin';
    const objectPath = `${dto.userId}/${fileId}.${safeExt}`;

    const file = await this.prisma.file.create({
      data: {
        id: fileId,
        bucket,
        objectPath,
        originalName: dto.fileName,
        mimeType: dto.mimeType,
        sizeBytes: BigInt(dto.sizeBytes),
        uploadedById: dto.userId,
        isPublic: dto.isPublic ?? false,
      },
    });

    const uploadUrl = await this.minio.getPresignedUploadUrl(bucket, objectPath);

    return {
      fileId: file.id,
      uploadUrl,
      objectPath,
      expiresIn: 3600,
    };
  }

  /**
   * Confirma que el archivo fue subido y existe en el backend.
   */
  async confirmUpload(fileId: string): Promise<void> {
    const file = await this.prisma.file.findUnique({ where: { id: fileId } });
    if (!file) throw new NotFoundException('Archivo no encontrado');

    const stat = await this.minio.statObject(file.bucket, file.objectPath);
    await this.prisma.file.update({
      where: { id: fileId },
      data: { sizeBytes: BigInt(stat.size) },
    });
  }

  /**
   * Sube un buffer directamente (uso desde el backend).
   */
  async uploadBuffer(
    bucket: string,
    objectPath: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<void> {
    await this.minio.putObject(bucket, objectPath, buffer, mimeType);
  }

  /**
   * Genera URL de descarga prefirmada.
   */
  async getDownloadUrl(fileId: string): Promise<string> {
    const file = await this.prisma.file.findUnique({ where: { id: fileId } });
    if (!file) throw new NotFoundException('Archivo no encontrado');
    return this.minio.getPresignedDownloadUrl(file.bucket, file.objectPath);
  }

  /**
   * Stream de lectura para servir el archivo.
   */
  getReadStream(bucket: string, objectPath: string) {
    return this.minio.getReadStream(bucket, objectPath);
  }

  /**
   * Stream de escritura para subir el archivo (driver filesystem).
   */
  getWriteStream(bucket: string, objectPath: string) {
    return this.minio.getWriteStream(bucket, objectPath);
  }

  async findById(fileId: string) {
    const file = await this.prisma.file.findUnique({ where: { id: fileId } });
    if (!file) throw new NotFoundException('Archivo no encontrado');
    return file;
  }

  async delete(fileId: string): Promise<void> {
    const file = await this.prisma.file.findUnique({ where: { id: fileId } });
    if (!file) return;
    await this.minio.removeObject(file.bucket, file.objectPath);
    await this.prisma.file.delete({ where: { id: fileId } });
  }
}
