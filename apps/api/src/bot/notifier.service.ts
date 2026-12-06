import { Injectable, OnModuleInit } from '@nestjs/common';
import { Opening } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { CollectResult, CollectorService } from '../sources/collector.service';
import { toOpeningView } from '../openings/opening-mapper';
import { matchesFilters } from '../shared/filters';
import { isOpen, todayIso } from '../shared/dates';
import { OpeningView } from '../shared/opening';
import { BotService } from './bot.service';
import { chunkLines, formatOpening, formatOpeningLine } from './messages';

// transforma o resultado de cada coleta em avisos no Telegram
@Injectable()
export class NotifierService implements OnModuleInit {

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly collector: CollectorService,
    private readonly bot: BotService,
  ) {}

  onModuleInit() {
    this.collector.onCollected((result) => this.handle(result));
  }

  private async handle(result: CollectResult) {

    // na primeira coleta tudo é "novo": marca como visto sem mandar 300 mensagens
    if (result.firstRun || !this.bot.status().running) {
      return;
    }

    const settings = await this.settings.get();
    if (!settings.enabled) {
      return;
    }

    const today = todayIso();
    const pick = (openings: Opening[]) =>
      openings
        .map((opening) => ({ opening, view: toOpeningView(opening) }))
        .filter(({ view }) => isOpen(view.registrationEnd, today) && matchesFilters(view, settings.filters));

    const created = pick(result.created);
    const extended = pick(result.extended);
    if (created.length === 0 && extended.length === 0) {
      return;
    }

    if (settings.mode === 'digest') {
      await this.sendDigest(created, extended);
      return;
    }

    for (const { opening, view } of created) {
      await this.record(opening, view, 'new', await this.bot.sendToApproved(formatOpening(view, 'new')));
    }
    for (const { opening, view } of extended) {
      await this.record(opening, view, 'update', await this.bot.sendToApproved(formatOpening(view, 'update')));
    }
  }

  private async sendDigest(created: Item[], extended: Item[]) {

    const lines: string[] = [];
    if (created.length > 0) {
      lines.push(`🧭 <b>${created.length} vaga(s) nova(s)</b>`, ...created.map(({ view }) => formatOpeningLine(view)));
    }
    if (extended.length > 0) {
      lines.push('', `⏳ <b>${extended.length} prazo(s) prorrogado(s)</b>`, ...extended.map(({ view }) => formatOpeningLine(view)));
    }

    // registra só quem recebeu a primeira parte (se ela falhou, nada foi entregue)
    let sentTo: bigint[] | null = null;
    for (const chunk of chunkLines(lines)) {
      const sent = await this.bot.sendToApproved(chunk);
      sentTo ??= sent;
    }

    for (const { opening, view } of created) {
      await this.record(opening, view, 'new', sentTo ?? []);
    }
    for (const { opening, view } of extended) {
      await this.record(opening, view, 'update', sentTo ?? []);
    }
  }

  private async record(opening: Opening, view: OpeningView, type: 'new' | 'update', chatIds: bigint[]) {

    if (chatIds.length === 0) {
      return;
    }

    await this.prisma.notification.createMany({
      data: chatIds.map((chatId) => ({ openingId: opening.id, chatId, type })),
    });
    await this.prisma.opening.update({
      where: { id: opening.id },
      data: { notifiedAt: new Date(), notifiedRegistrationEnd: opening.registrationEnd },
    });
  }
}

interface Item {
  opening: Opening;
  view: OpeningView;
}
