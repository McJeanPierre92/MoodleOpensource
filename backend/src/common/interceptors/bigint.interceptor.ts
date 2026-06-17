import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

/**
 * Convierte recursivamente BigInt a Number en respuestas JSON.
 * Prisma usa BigInt para campos como sizeBytes; JSON.stringify no los soporta.
 */
@Injectable()
export class BigIntInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((data) => this.transform(data)));
  }

  private transform(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (typeof value === 'bigint') return Number(value);
    if (Array.isArray(value)) return value.map((v) => this.transform(v));
    if (value instanceof Date) return value.toISOString();
    if (typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) {
        out[k] = this.transform(v);
      }
      return out;
    }
    return value;
  }
}
