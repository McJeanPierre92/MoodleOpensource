import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { createHmac, randomUUID } from 'crypto';

@Injectable()
export class LtiService {
  constructor(private prisma: PrismaService) {}

  async listTools(organizationId: string) {
    return this.prisma.ltiTool.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async findById(id: string) {
    const tool = await this.prisma.ltiTool.findUnique({ where: { id } });
    if (!tool) throw new NotFoundException('LTI tool no encontrado');
    return tool;
  }

  async create(
    organizationId: string,
    dto: { name: string; launchUrl: string; consumerKey: string; consumerSecret: string; customParams?: Record<string, any> },
  ) {
    return this.prisma.ltiTool.create({
      data: {
        organizationId,
        name: dto.name,
        launchUrl: dto.launchUrl,
        consumerKey: dto.consumerKey,
        consumerSecret: dto.consumerSecret,
        customParams: dto.customParams ?? {},
      },
    });
  }

  async update(id: string, dto: any) {
    return this.prisma.ltiTool.update({ where: { id }, data: dto });
  }

  async delete(id: string) {
    await this.prisma.ltiTool.delete({ where: { id } });
    return { deleted: true };
  }

  /**
   * Construye un LTI 1.3 launch URL firmado (versión simplificada).
   * En producción esto usa OAuth 2.0 + JWT con plataforma LTI completa.
   */
  async buildLaunch(toolId: string, params: {
    userId: string;
    courseId: string;
    resourceLinkId?: string;
  }) {
    const tool = await this.findById(toolId);

    const nonce = randomUUID();
    const state = randomUUID();
    const messageType = 'LtiResourceLinkRequest';
    const ltiVersion = '1.3.0';
    const deploymentId = `deployment-${tool.id.slice(0, 8)}`;

    // Simulación de claims firmados
    const claims: Record<string, any> = {
      iss: 'https://moodle-opensource.local',
      sub: params.userId,
      aud: tool.consumerKey,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      nonce,
      'https://purl.imsglobal.org/spec/lti/claim/message_type': messageType,
      'https://purl.imsglobal.org/spec/lti/claim/version': ltiVersion,
      'https://purl.imsglobal.org/spec/lti/claim/deployment_id': deploymentId,
      'https://purl.imsglobal.org/spec/lti/claim/target_link_uri': tool.launchUrl,
      'https://purl.imsglobal.org/spec/lti/claim/resource_link': {
        id: params.resourceLinkId || `rl-${params.courseId}`,
        title: 'LTI Resource',
      },
      'https://purl.imsglobal.org/spec/lti/claim/context': {
        id: params.courseId,
        label: 'Course',
      },
      'https://purl.imsglobal.org/spec/lti/claim/tool_platform': {
        guid: 'moodle-opensource.local',
        name: 'Moodle OpenSource',
        product_family_code: 'moodle-opensource',
        version: '1.0.0',
      },
    };

    // En producción se firmaría con JWT (RS256). Acá solo se firma con HMAC
    // para fines de la implementación. La plataforma real validaría la firma
    // con la clave pública del issuer.
    const signature = createHmac('sha256', tool.consumerSecret)
      .update(JSON.stringify(claims))
      .digest('hex');

    return {
      launchUrl: tool.launchUrl,
      method: 'POST' as const,
      params: {
        ...claims,
        ...((tool.customParams as Record<string, any>) || {}),
        signature,
      },
    };
  }
}
