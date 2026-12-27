import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let db = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      db = true;
    } catch {
      db = false;
    }

    const payload = {
      status: db ? 'ok' : 'degraded',
      db,
      uptime: Math.floor(process.uptime()),
    };

    if (!db) {
      throw new ServiceUnavailableException(payload);
    }

    return payload;
  }
}
