import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BotFilters, DEFAULT_FILTERS, sanitizeFilters } from '../shared/filters';

export type NotifyMode = 'each' | 'digest';

export interface Settings {
  filters: BotFilters;
  enabled: boolean;
  collectTimes: string[];
  mode: NotifyMode;
  reminderDays: number;
}

const DEFAULT_TIMES = ['07:00', '19:00'];

@Injectable()
export class SettingsService {

  private listeners: ((settings: Settings) => void)[] = [];

  constructor(private readonly prisma: PrismaService) {}

  // o agendador se inscreve aqui para refazer os horários quando a configuração muda
  onChange(listener: (settings: Settings) => void) {
    this.listeners.push(listener);
  }

  async get(): Promise<Settings> {

    const row = await this.prisma.botSettings.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1, filters: { ...DEFAULT_FILTERS }, collectTimes: DEFAULT_TIMES },
    });

    return {
      filters: sanitizeFilters(row.filters),
      enabled: row.enabled,
      collectTimes: sanitizeTimes(row.collectTimes),
      mode: row.mode === 'digest' ? 'digest' : 'each',
      reminderDays: row.reminderDays,
    };
  }

  async update(changes: Partial<Settings>): Promise<Settings> {

    const current = await this.get();
    const next: Settings = {
      filters: changes.filters !== undefined ? sanitizeFilters(changes.filters) : current.filters,
      enabled: typeof changes.enabled === 'boolean' ? changes.enabled : current.enabled,
      collectTimes: changes.collectTimes !== undefined ? validateTimes(changes.collectTimes) : current.collectTimes,
      mode: changes.mode === 'digest' || changes.mode === 'each' ? changes.mode : current.mode,
      reminderDays: validReminder(changes.reminderDays) ? changes.reminderDays : current.reminderDays,
    };

    await this.prisma.botSettings.update({
      where: { id: 1 },
      data: {
        filters: { ...next.filters },
        enabled: next.enabled,
        collectTimes: next.collectTimes,
        mode: next.mode,
        reminderDays: next.reminderDays,
      },
    });

    for (const listener of this.listeners) {
      listener(next);
    }

    return next;
  }

  async updateFilters(change: (filters: BotFilters) => BotFilters): Promise<Settings> {

    const current = await this.get();

    return this.update({ filters: change(current.filters) });
  }
}

// 0 desliga o lembrete; até 15 dias antes
export function validReminder(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 15;
}

function sanitizeTimes(value: unknown): string[] {

  if (!Array.isArray(value)) {
    return DEFAULT_TIMES;
  }

  return value.filter((time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)).sort();
}

function validateTimes(value: unknown): string[] {

  if (!Array.isArray(value) || value.some((time) => typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
    throw new BadRequestException('Horários inválidos: use o formato HH:MM.');
  }

  return [...new Set(value as string[])].sort();
}
