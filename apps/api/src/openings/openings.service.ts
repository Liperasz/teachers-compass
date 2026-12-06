import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BotFilters, matchesFilters } from '../shared/filters';
import { isOpen, todayIso } from '../shared/dates';
import { OpeningView } from '../shared/opening';
import { normalize } from '../shared/text';
import { toOpeningView } from './opening-mapper';

@Injectable()
export class OpeningsService {

  constructor(private readonly prisma: PrismaService) {}

  // vagas que ainda aparecem na fonte, prazo mais próximo primeiro
  async listActive(): Promise<OpeningView[]> {

    const openings = await this.prisma.opening.findMany({ where: { active: true } });

    return openings.map(toOpeningView).sort(compareDeadline);
  }

  // abertas que passam nos filtros do bot
  async listMatching(filters: BotFilters): Promise<OpeningView[]> {

    const today = todayIso();
    const openings = await this.listActive();

    return openings.filter((opening) => isOpen(opening.registrationEnd, today) && matchesFilters(opening, filters));
  }

  // busca livre do bot (ignora os filtros, olha só as abertas)
  async search(query: string): Promise<OpeningView[]> {

    const today = todayIso();
    const words = normalize(query).split(' ').filter(Boolean);
    const openings = await this.listActive();

    return openings.filter((opening) => {
      const text = normalize(
        `${opening.title} ${opening.organization} ${opening.position} ${opening.cities.join(' ')} ${opening.state}`,
      );
      return isOpen(opening.registrationEnd, today) && words.every((word) => text.includes(word));
    });
  }

  async lastRuns() {

    const [lastRun, lastSuccess] = await Promise.all([
      this.prisma.collectionRun.findFirst({ where: { finishedAt: { not: null } }, orderBy: { startedAt: 'desc' } }),
      this.prisma.collectionRun.findFirst({ where: { finishedAt: { not: null }, error: null }, orderBy: { startedAt: 'desc' } }),
    ]);

    return {
      lastRunAt: lastRun?.finishedAt?.toISOString() ?? null,
      lastError: lastRun?.error ?? null,
      lastSuccessAt: lastSuccess?.finishedAt?.toISOString() ?? null,
    };
  }
}

// sem prazo vai para o fim da lista
export function compareDeadline(a: OpeningView, b: OpeningView): number {
  return (a.registrationEnd ?? '9999').localeCompare(b.registrationEnd ?? '9999');
}
