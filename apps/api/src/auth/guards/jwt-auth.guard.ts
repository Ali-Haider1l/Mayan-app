import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service';

export interface AuthenticatedRequest {\n  headers: Record<string, string | undefined>;\n  ip?: string;\n  path?: string;
  user: { id: string; role: 'USER' | 'ADMIN'; deviceId: string };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers['authorization'];
    if (typeof header !== 'string' || !header.startsWith('Bearer ')) throw new UnauthorizedException('Bearer token required');
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) throw new UnauthorizedException('Authentication is unavailable');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; deviceId: string; type: string }>(header.slice(7), { secret });
      if (payload.type !== 'access' || !payload.sub || !payload.deviceId) throw new Error('Invalid token claims');
      const device = await this.prisma.device.findFirst({ where: { id: payload.deviceId, userId: payload.sub, revokedAt: null }, include: { user: { select: { id: true, role: true, status: true } } } });
      if (!device || device.user.status !== 'ACTIVE') throw new Error('Session revoked');
      request.user = { id: device.user.id, role: device.user.role, deviceId: device.id };
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
