import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RbacService } from '../../rbac/rbac.service';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { CurrentOrg } from '../decorators/current-org.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // Sin decorador @RequirePermissions → permitir
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.id;

    if (!userId) throw new ForbiddenException('No autenticado');

    // Resolver orgId del header o del user
    const headerOrgId = request.headers['x-org-id'];
    const user = request.user;
    const orgId =
      headerOrgId || user.currentOrgId || user.memberships?.[0]?.organizationId;

    if (!orgId) {
      throw new ForbiddenException('Sin organización activa');
    }

    // Adjuntar al request para CurrentOrg
    request.headers['x-org-id'] = orgId;
    request.user.currentOrgId = orgId;

    const hasAll = await this.rbacService.hasAllPermissions(
      userId,
      orgId,
      required,
    );

    if (!hasAll) {
      throw new ForbiddenException(
        `Faltan permisos: ${required.join(', ')}`,
      );
    }
    return true;
  }
}
