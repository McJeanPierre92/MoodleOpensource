import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { JwtPayload } from './strategies/jwt.strategy';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private rbac: RbacService,
  ) {}

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return user;
  }

  private signTokens(userId: string, email: string) {
    const accessSecret = this.config.get<string>('JWT_SECRET') || 'dev-secret';
    const refreshSecret =
      this.config.get<string>('JWT_REFRESH_SECRET') || 'dev-refresh-secret';
    const accessExpiresIn = this.config.get<string>('JWT_EXPIRATION') || '15m';
    const refreshExpiresIn =
      this.config.get<string>('JWT_REFRESH_EXPIRATION') || '7d';

    const accessToken = this.jwt.sign(
      { sub: userId, email, type: 'access' } as JwtPayload,
      { secret: accessSecret, expiresIn: accessExpiresIn },
    );
    const refreshToken = this.jwt.sign(
      { sub: userId, email, type: 'refresh' } as JwtPayload,
      { secret: refreshSecret, expiresIn: refreshExpiresIn },
    );

    // expiresIn en segundos
    const expiresIn = this.parseExpiresIn(accessExpiresIn);

    return { accessToken, refreshToken, expiresIn };
  }

  private parseExpiresIn(value: string): number {
    const match = value.match(/^(\d+)([smhd])$/);
    if (!match) return 900;
    const num = parseInt(match[1], 10);
    const unit = match[2];
    const mul = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
    return num * mul;
  }

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password);

    // Update lastLoginAt
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.signTokens(user.id, user.email);
  }

  async refresh(refreshToken: string) {
    try {
      const refreshSecret =
        this.config.get<string>('JWT_REFRESH_SECRET') || 'dev-refresh-secret';
      const payload = this.jwt.verify<JwtPayload>(refreshToken, {
        secret: refreshSecret,
      });
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Token inválido');
      }
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (!user || user.deletedAt || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Usuario inactivo');
      }
      return this.signTokens(user.id, user.email);
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  async getMe(userId: string, organizationId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { isActive: true },
          include: {
            organization: {
              select: { id: true, name: true, slug: true, isActive: true },
            },
          },
        },
      },
    });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');

    const activeMemberships = user.memberships
      .filter((m) => m.organization.isActive)
      .map((m) => ({
        id: m.organizationId,
        name: m.organization.name,
        slug: m.organization.slug,
        role: m.role,
      }));

    const targetOrgId =
      organizationId || activeMemberships[0]?.id;

    const effectivePermissions = targetOrgId
      ? await this.rbac.getUserEffectivePermissions(userId, targetOrgId)
      : [];

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      organizations: activeMemberships,
      effectivePermissions,
    };
  }
}
