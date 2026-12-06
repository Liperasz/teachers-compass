import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const LIMIT = 300;

@Controller('api/history')
export class HistoryController {

  constructor(private readonly prisma: PrismaService) {}

  @Get('notifications')
  async notifications() {

    const notifications = await this.prisma.notification.findMany({
      orderBy: { sentAt: 'desc' },
      take: LIMIT,
      include: { opening: true, chat: true },
    });

    return notifications.map((notification) => ({
      id: notification.id,
      type: notification.type,
      sentAt: notification.sentAt.toISOString(),
      chatName: notification.chat.name,
      organization: notification.opening.organization,
      position: notification.opening.position,
      state: notification.opening.state,
      cities: notification.opening.cities,
      url: notification.opening.externalId,
    }));
  }

  @Get('runs')
  runs() {
    return this.prisma.collectionRun.findMany({ orderBy: { startedAt: 'desc' }, take: LIMIT });
  }
}
