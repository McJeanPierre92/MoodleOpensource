import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Request } from 'express';
import { AuditService } from './audit.service';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator';

interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
}

/**
 * Interceptor que registra automáticamente acciones de mutación exitosas
 * (POST/PATCH/PUT/DELETE) en el audit log. No registra lecturas (GET) ni errores.
 *
 * La acción queda registrada con:
 *  - action: el método HTTP en mayúsculas
 *  - entityType: el primer segmento de la URL (p.ej. "courses", "users")
 *  - entityId: el primer UUID-like que aparezca en la URL
 *  - oldValues/newValues: en POST/PATCH intentamos capturar el body y la respuesta
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(private audit: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const method = req.method?.toUpperCase();
    if (!method || method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next.handle();
    }

    const user = req.user;
    const orgId = user?.currentOrgId || user?.memberships?.[0]?.organizationId;
    if (!user?.id || !orgId) {
      // Sin auth o sin org no podemos asociar a tenant, skip
      return next.handle();
    }

    const url = req.originalUrl || req.url;
    const entityType = this.extractEntityType(url);
    const entityId = this.extractEntityId(url);
    const body = req.body as Record<string, unknown> | undefined;

    return next.handle().pipe(
      tap({
        next: () => {
          // No bloqueamos la respuesta si falla el log
          this.audit
            .log({
              organizationId: orgId,
              userId: user.id,
              action: method,
              entityType,
              entityId: entityId || (body?.id as string) || 'unknown',
              newValues: this.sanitize(body),
              ipAddress: req.ip,
              userAgent: req.headers['user-agent'],
            })
            .catch((e) => this.logger.warn(`Audit log failed: ${e.message}`));
        },
        error: () => {
          // No logueamos errores: ya hay HttpExceptionFilter que los registra
        },
      }),
    );
  }

  private extractEntityType(url: string): string {
    // /api/courses/abc-123/sections -> "courses"
    // /api/users/abc-123 -> "users"
    const parts = url.split('?')[0].split('/').filter(Boolean);
    // Ignorar prefijos comunes
    const skip = new Set(['api', 'auth', 'notifications', 'calendar', 'audit-log', 'reports']);
    for (const p of parts) {
      if (!skip.has(p)) return p;
    }
    return 'unknown';
  }

  private extractEntityId(url: string): string | null {
    // Buscar el primer UUID (8-4-4-4-12)
    const match = url.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    return match ? match[0] : null;
  }

  /** Quitar campos sensibles antes de persistir en audit */
  private sanitize(obj: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
    if (!obj) return undefined;
    const { password, passwordHash, token, accessToken, refreshToken, ...rest } = obj;
    return rest;
  }
}
