import { Controller, Get, Query } from '@nestjs/common';
import { CollectorService } from '../sources/collector.service';
import { MUNICIPALITIES, STATES } from '../sources/municipalities';
import { OpeningsService } from './openings.service';

// cache curto: ao abrir a página coleta se a última tiver mais de 5 min; o botão "Atualizar" aceita 1 min
const OPEN_MAX_AGE_MS = 5 * 60_000;
const REFRESH_MAX_AGE_MS = 60_000;

@Controller('api')
export class OpeningsController {

  constructor(
    private readonly openings: OpeningsService,
    private readonly collector: CollectorService,
  ) {}

  @Get('openings')
  async list(@Query('refresh') refresh?: string) {

    await this.collector.ensureFresh(refresh ? REFRESH_MAX_AGE_MS : OPEN_MAX_AGE_MS);
    const [openings, runs] = await Promise.all([this.openings.listActive(), this.openings.lastRuns()]);

    return { openings, ...runs };
  }

  // lista do IBGE para as sugestões de cidade no site
  @Get('municipalities')
  municipalities() {
    return { states: STATES, municipalities: MUNICIPALITIES };
  }
}
