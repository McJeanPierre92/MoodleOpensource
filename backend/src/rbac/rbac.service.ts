import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OrgRole } from '@prisma/client';

/**
 * Permisos implícitos por OrgRole. Se evalúan en UNION con los permisos de los
 * UserRoles personalizados. La fuente de verdad para permisos custom sigue
 * siendo la tabla Permission + RolePermission (sembrada al inicio).
 *
 * SUPER_ADMIN: 'super_admin' (todos los permisos) se evalúa en hasPermission.
 */
const BASE_ROLE_PERMISSIONS: Record<OrgRole, string[]> = {
  SUPER_ADMIN: ['*'],
  ADMIN: [
    'org.manage', 'user.create', 'user.read', 'user.update', 'user.delete',
    'user.manage_roles',
    'course.create', 'course.read', 'course.update', 'course.delete',
    'course.manage_content',
    'category.manage',
    'enrollment.manage', 'enrollment.view',
    'activity.create', 'activity.edit', 'activity.delete',
    'grade.view_all', 'grade.view_own', 'grade.edit', 'grade.export',
    'assignment.submit', 'assignment.grade',
    'quiz.attempt', 'quiz.manage_questions', 'quiz.grade_essay',
    'forum.post', 'forum.moderate',
    'org.view_audit', 'org.view_reports',
    'scorm.upload', 'lti.configure',
  ],
  MANAGER: [
    'user.read',
    'course.create', 'course.read', 'course.update', 'course.manage_content',
    'category.manage',
    'enrollment.manage', 'enrollment.view',
    'activity.create', 'activity.edit', 'activity.delete',
    'grade.view_all', 'grade.edit', 'grade.export',
    'assignment.grade',
    'quiz.manage_questions', 'quiz.grade_essay',
    'forum.moderate',
    'org.view_reports',
    'scorm.upload',
  ],
  TEACHER: [
    'course.read', 'course.manage_content',
    'enrollment.view',
    'activity.create', 'activity.edit', 'activity.delete',
    'grade.view_all', 'grade.edit', 'grade.export',
    'assignment.grade', 'quiz.manage_questions', 'quiz.grade_essay',
    'forum.moderate', 'forum.post',
  ],
  TEACHER_ASSISTANT: [
    'course.read',
    'enrollment.view',
    'grade.view_all', 'grade.edit',
    'assignment.grade', 'quiz.grade_essay',
    'forum.post',
  ],
  STUDENT: [
    'course.read',
    'grade.view_own',
    'assignment.submit',
    'quiz.attempt',
    'forum.post',
  ],
};

@Injectable()
export class RbacService {
  constructor(private prisma: PrismaService) {}

  /**
   * Obtiene todos los permisos efectivos de un usuario en una organización.
   * Combina: permisos del rol base (OrgRole) + permisos de UserRoles personalizados.
   */
  async getUserEffectivePermissions(
    userId: string,
    organizationId: string,
  ): Promise<string[]> {
    const membership = await this.prisma.organizationMembership.findUnique({
      where: {
        userId_organizationId: { userId, organizationId },
      },
    });

    if (!membership || !membership.isActive) return [];

    const basePerms = BASE_ROLE_PERMISSIONS[membership.role] || [];

    const userRoles = await this.prisma.userRole.findMany({
      where: {
        userId,
        role: { organizationId },
      },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
      },
    });

    const customPerms = userRoles.flatMap((ur) =>
      ur.role.rolePermissions.map((rp) => rp.permission.codename),
    );

    return Array.from(new Set([...basePerms, ...customPerms]));
  }

  async hasPermission(
    userId: string,
    organizationId: string,
    permission: string,
  ): Promise<boolean> {
    const perms = await this.getUserEffectivePermissions(userId, organizationId);
    return perms.includes('*') || perms.includes(permission);
  }

  async hasAllPermissions(
    userId: string,
    organizationId: string,
    permissions: string[],
  ): Promise<boolean> {
    const perms = await this.getUserEffectivePermissions(userId, organizationId);
    if (perms.includes('*')) return true;
    return permissions.every((p) => perms.includes(p));
  }

  async hasAnyPermission(
    userId: string,
    organizationId: string,
    permissions: string[],
  ): Promise<boolean> {
    const perms = await this.getUserEffectivePermissions(userId, organizationId);
    if (perms.includes('*')) return true;
    return permissions.some((p) => perms.includes(p));
  }

  // === CRUD de roles y permisos ===

  async listPermissions(organizationId: string) {
    return this.prisma.permission.findMany({
      where: { organizationId },
      orderBy: { codename: 'asc' },
    });
  }

  async listRoles(organizationId: string) {
    return this.prisma.role.findMany({
      where: { organizationId },
      include: {
        rolePermissions: {
          include: { permission: true },
        },
        _count: { select: { userRoles: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getRole(roleId: string) {
    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        rolePermissions: { include: { permission: true } },
      },
    });
    if (!role) throw new NotFoundException('Rol no encontrado');
    return role;
  }

  async createRole(
    organizationId: string,
    name: string,
    permissionIds: string[] = [],
  ) {
    return this.prisma.role.create({
      data: {
        organizationId,
        name,
        isSystem: false,
        rolePermissions: {
          create: permissionIds.map((id) => ({ permissionId: id })),
        },
      },
      include: {
        rolePermissions: { include: { permission: true } },
      },
    });
  }

  async updateRole(roleId: string, name?: string, permissionIds?: string[]) {
    const data: any = {};
    if (name !== undefined) data.name = name;

    if (permissionIds !== undefined) {
      await this.prisma.rolePermission.deleteMany({ where: { roleId } });
      if (permissionIds.length > 0) {
        await this.prisma.rolePermission.createMany({
          data: permissionIds.map((id) => ({
            roleId,
            permissionId: id,
          })),
        });
      }
    }

    return this.prisma.role.update({
      where: { id: roleId },
      data,
      include: { rolePermissions: { include: { permission: true } } },
    });
  }

  async deleteRole(roleId: string) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Rol no encontrado');
    if (role.isSystem) {
      throw new (await import('@nestjs/common')).BadRequestException(
        'No se pueden eliminar roles del sistema',
      );
    }
    await this.prisma.role.delete({ where: { id: roleId } });
    return { deleted: true };
  }

  async assignRoleToUser(userId: string, roleId: string) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Rol no encontrado');
    return this.prisma.userRole.upsert({
      where: { userId_roleId: { userId, roleId } },
      update: {},
      create: { userId, roleId },
      include: { role: true },
    });
  }

  async removeRoleFromUser(userId: string, roleId: string) {
    await this.prisma.userRole.delete({
      where: { userId_roleId: { userId, roleId } },
    }).catch(() => null);
    return { removed: true };
  }

  async listUserRoles(userId: string, organizationId: string) {
    return this.prisma.userRole.findMany({
      where: {
        userId,
        role: { organizationId },
      },
      include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
    });
  }
}
