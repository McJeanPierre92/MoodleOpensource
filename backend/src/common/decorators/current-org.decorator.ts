import { createParamDecorator, ExecutionContext, BadRequestException } from '@nestjs/common';

/**
 * Extrae el organizationId activo del request.
 * Prioridad: header X-Org-Id > currentOrgId del usuario > primera membership.
 */
export const CurrentOrg = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest();
    const headerOrgId = request.headers['x-org-id'];
    const userOrgId = request.user?.currentOrgId;
    const firstMembership = request.user?.memberships?.[0]?.organizationId;

    const orgId = headerOrgId || userOrgId || firstMembership;

    if (!orgId) {
      throw new BadRequestException('No se especificó organización activa');
    }
    return orgId;
  },
);
