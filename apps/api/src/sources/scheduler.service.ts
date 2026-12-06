import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { CronJob } from 'cron';
import { SettingsService } from '../settings/settings.service';
import { CollectorService } from './collector.service';

const TIME_ZONE = process.env.TZ || 'America/Sao_Paulo';

// coletas automáticas nos horários configurados no site (rodam mesmo com o site fechado)
@Injectable()
export class SchedulerService implements OnApplicationBootstrap, OnModuleDestroy {

  private readonly logger = new Logger(SchedulerService.name);
  private jobs: CronJob[] = [];

  constructor(
    private readonly settings: SettingsService,
    private readonly collector: CollectorService,
  ) {}

  async onApplicationBootstrap() {

    this.settings.onChange((settings) => this.schedule(settings.collectTimes));
    this.schedule((await this.settings.get()).collectTimes);
  }

  onModuleDestroy() {
    this.stopAll();
  }

  private schedule(times: string[]) {

    this.stopAll();
    this.jobs = times.map((time) => {
      const [hour, minute] = time.split(':').map(Number);
      return CronJob.from({
        cronTime: `0 ${minute} ${hour} * * *`,
        onTick: () => void this.collector.collect('schedule'),
        start: true,
        timeZone: TIME_ZONE,
      });
    });
    this.logger.log(`coletas agendadas: ${times.join(', ') || 'nenhuma'}`);
  }

  private stopAll() {

    for (const job of this.jobs) {
      job.stop();
    }
    this.jobs = [];
  }
}
