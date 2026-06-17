import {
  Injectable,
  Logger,
  OnModuleInit,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import { promises as fs, createReadStream, createWriteStream } from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

export type StorageDriver = 'minio' | 'fs';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private client?: Minio.Client;
  private readonly driver: StorageDriver;
  private readonly localPath: string;
  private readonly defaultBucket: string;
  private readonly buckets: string[];

  constructor(private config: ConfigService) {
    this.driver = (this.config.get<string>('STORAGE_DRIVER') || 'fs') as StorageDriver;
    this.localPath = this.config.get<string>('STORAGE_LOCAL_PATH') || './uploads';
    this.defaultBucket = this.config.get<string>('MINIO_DEFAULT_BUCKET') || 'moodle';
    // Si el usuario define un solo bucket (MINIO_DEFAULT_BUCKET), lo usamos
    // como almacenamiento principal y creamos también los legacy para retrocompat.
    this.buckets = this.config.get<string>('MINIO_DEFAULT_BUCKET')
      ? [this.defaultBucket]
      : ['lms-files', 'lms-submissions', 'lms-avatars', 'lms-scorm', 'lms-temp'];
  }

  /**
   * Devuelve el bucket real para un "tipo lógico" (files, submissions, etc).
   * Si solo se configuró un bucket, todo va allí.
   */
  resolveBucket(logical: string): string {
    if (this.buckets.length === 1) return this.buckets[0];
    const match = this.buckets.find(
      (b) => b === logical || b.endsWith(`-${logical}`),
    );
    return match || this.defaultBucket;
  }

  async onModuleInit() {
    if (this.driver === 'minio') {
      this.client = new Minio.Client({
        endPoint: this.config.get<string>('MINIO_ENDPOINT', 'localhost'),
        port: this.config.get<number>('MINIO_PORT', 9000),
        useSSL: this.config.get<string>('MINIO_USE_SSL', 'false') === 'true',
        accessKey: this.config.get<string>('MINIO_ACCESS_KEY', 'minioadmin'),
        secretKey: this.config.get<string>('MINIO_SECRET_KEY', 'minioadmin'),
      });

      for (const bucket of this.buckets) {
        const exists = await this.client.bucketExists(bucket);
        if (!exists) {
          await this.client.makeBucket(bucket);
          this.logger.log(`Bucket creado: ${bucket}`);
        }
      }
      this.logger.log(
        `Storage driver: minio en ${this.config.get('MINIO_ENDPOINT')}:${this.config.get('MINIO_PORT')} · bucket(s): ${this.buckets.join(', ')}`,
      );
    } else {
      await fs.mkdir(this.localPath, { recursive: true });
      for (const bucket of this.buckets) {
        await fs.mkdir(path.join(this.localPath, bucket), { recursive: true });
      }
      this.logger.log(`Storage driver: filesystem local en ${this.localPath}`);
    }
  }

  /**
   * Sube un buffer al backend configurado.
   */
  async putObject(
    bucket: string,
    objectPath: string,
    buffer: Buffer,
    _mimeType: string,
  ): Promise<void> {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      await this.client.putObject(b, objectPath, buffer, buffer.length);
    } else {
      const fullPath = path.join(this.localPath, b, objectPath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, buffer);
    }
  }

  /**
   * Crea un stream de lectura del objeto.
   */
  getReadStream(bucket: string, objectPath: string): NodeJS.ReadableStream {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      return this.client.getObject(b, objectPath) as unknown as NodeJS.ReadableStream;
    }
    return createReadStream(path.join(this.localPath, b, objectPath));
  }

  /**
   * Crea un stream de escritura (para upload streaming).
   */
  getWriteStream(bucket: string, objectPath: string): NodeJS.WritableStream {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      const tmp = path.join(this.localPath, 'lms-temp', `${uuidv4()}.tmp`);
      require('fs').mkdirSync(path.dirname(tmp), { recursive: true });
      return createWriteStream(tmp);
    }
    const fullPath = path.join(this.localPath, b, objectPath);
    require('fs').mkdirSync(path.dirname(fullPath), { recursive: true });
    return createWriteStream(fullPath);
  }

  /**
   * Genera URL prefirmada para upload directo (solo minio).
   * En modo fs, devuelve una URL interna del backend que acepta PUT.
   */
  async getPresignedUploadUrl(
    bucket: string,
    objectPath: string,
    expirySeconds: number = 3600,
  ): Promise<string> {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      return this.client.presignedPutObject(b, objectPath, expirySeconds);
    }
    return `/api/files/internal-upload?bucket=${b}&path=${encodeURIComponent(
      objectPath,
    )}&expires=${Date.now() + expirySeconds * 1000}`;
  }

  /**
   * Genera URL prefirmada para descarga.
   */
  async getPresignedDownloadUrl(
    bucket: string,
    objectPath: string,
    expirySeconds: number = 3600,
  ): Promise<string> {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      return this.client.presignedGetObject(b, objectPath, expirySeconds);
    }
    return `/api/files/internal-download?bucket=${b}&path=${encodeURIComponent(
      objectPath,
    )}&expires=${Date.now() + expirySeconds * 1000}`;
  }

  async statObject(bucket: string, objectPath: string): Promise<{ size: number }> {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      const stat = await this.client.statObject(b, objectPath);
      return { size: stat.size };
    }
    const stat = await fs.stat(path.join(this.localPath, b, objectPath));
    return { size: stat.size };
  }

  async removeObject(bucket: string, objectPath: string): Promise<void> {
    const b = this.resolveBucket(bucket);
    if (this.driver === 'minio' && this.client) {
      await this.client.removeObject(b, objectPath);
    } else {
      await fs.unlink(path.join(this.localPath, b, objectPath)).catch(() => null);
    }
  }

  getDriver(): StorageDriver {
    return this.driver;
  }
}
