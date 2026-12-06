import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { existsSync } from 'fs';
import { join } from 'path';
import { BotController } from './bot/bot.controller';
import { BotService } from './bot/bot.service';
import { NotifierService } from './bot/notifier.service';
import { HistoryController } from './history/history.controller';
import { OpeningsController } from './openings/openings.controller';
import { OpeningsService } from './openings/openings.service';
import { PrismaModule } from './prisma/prisma.module';
import { SettingsModule } from './settings/settings.module';
import { CollectorService } from './sources/collector.service';
import { SchedulerService } from './sources/scheduler.service';

// build do React (apps/web/dist); no desenvolvimento quem serve o front é o Vite
const WEB_DIST = join(__dirname, '..', '..', 'web', 'dist');

@Module({
  imports: [
    PrismaModule,
    SettingsModule,
    ...(existsSync(WEB_DIST) ? [ServeStaticModule.forRoot({ rootPath: WEB_DIST, exclude: ['/api/{*path}'] })] : []),
  ],
  controllers: [OpeningsController, BotController, HistoryController],
  providers: [OpeningsService, CollectorService, SchedulerService, BotService, NotifierService],
})
export class AppModule {}
