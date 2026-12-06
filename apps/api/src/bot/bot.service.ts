import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Bot, Context } from 'grammy';
import { PrismaService } from '../prisma/prisma.service';
import { OpeningsService } from '../openings/openings.service';
import { SettingsService } from '../settings/settings.service';
import { STATES, formatCity, searchMunicipalities } from '../sources/municipalities';
import { normalize } from '../shared/text';
import { HELP_TEXT, chunkLines, escapeHtml, formatFilters, formatOpeningLine } from './messages';

const MAX_LIST = 40;

@Injectable()
export class BotService implements OnApplicationBootstrap, OnModuleDestroy {

  private readonly logger = new Logger(BotService.name);
  private bot: Bot | null = null;
  private username: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly openings: OpeningsService,
  ) {}

  // sem token o resto do sistema funciona normalmente, só não tem Telegram
  async onApplicationBootstrap() {

    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!token) {
      this.logger.warn('TELEGRAM_BOT_TOKEN vazio: bot desligado');
      return;
    }

    const bot = new Bot(token);
    this.registerCommands(bot);
    bot.catch((error) => this.logger.error(`erro no bot: ${error.message}`));

    try {

      await bot.init();
      this.username = bot.botInfo.username ?? null;
      await bot.api.setMyCommands([
        { command: 'filtros', description: 'Mostra os filtros atuais' },
        { command: 'abertas', description: 'Vagas abertas que passam nos filtros' },
        { command: 'buscar', description: 'Procura nas vagas abertas' },
        { command: 'ufs', description: 'Define as UFs (ex.: /ufs SP MG)' },
        { command: 'cidade', description: 'Adiciona uma cidade' },
        { command: 'semcidade', description: 'Remove uma cidade' },
        { command: 'pausar', description: 'Para os avisos' },
        { command: 'retomar', description: 'Volta os avisos' },
        { command: 'ajuda', description: 'Lista os comandos' },
      ]);

    } catch (error) {
      this.logger.error(`não consegui iniciar o bot (token certo?): ${error}`);
      return;
    }

    this.bot = bot;
    // long polling roda em segundo plano; não pode ter outro processo usando o mesmo token
    void bot.start({ drop_pending_updates: true }).catch((error) => {
      this.logger.error(`polling parou: ${error}`);
      this.bot = null;
    });
    this.logger.log(`bot @${this.username} rodando`);
  }

  async onModuleDestroy() {
    await this.bot?.stop();
  }

  status() {
    return { configured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()), running: this.bot !== null, username: this.username };
  }

  // manda para todos os chats aprovados e devolve para quais foi
  async sendToApproved(text: string): Promise<bigint[]> {

    if (this.bot === null) {
      return [];
    }

    const chats = await this.prisma.telegramChat.findMany({ where: { approved: true } });
    const sent: bigint[] = [];

    for (const chat of chats) {
      try {
        await this.bot.api.sendMessage(chat.chatId.toString(), text, {
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
        });
        sent.push(chat.chatId);
      } catch (error) {
        this.logger.error(`falha ao mandar para ${chat.name}: ${error}`);
      }
    }

    return sent;
  }

  private registerCommands(bot: Bot) {

    bot.command('start', async (ctx) => {

      const chatId = BigInt(ctx.chat.id);
      const chat = await this.prisma.telegramChat.upsert({
        where: { chatId },
        update: { name: chatName(ctx) },
        create: { chatId, name: chatName(ctx) },
      });

      if (chat.approved) {
        await reply(ctx, `Este chat já está recebendo os avisos.\n\n${HELP_TEXT}`);
      } else {
        await reply(ctx, 'Pedido registrado. Aprove este chat no site (aba Bot do Telegram) para começar a receber os avisos.');
      }
    });

    bot.command(['ajuda', 'help'], (ctx) => this.approvedOnly(ctx, () => reply(ctx, HELP_TEXT)));

    bot.command('filtros', (ctx) =>
      this.approvedOnly(ctx, async () => {
        const settings = await this.settings.get();
        await reply(ctx, formatFilters(settings.filters, settings.enabled));
      }),
    );

    bot.command('ufs', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const args = ctx.match.trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
        if (args.length === 0) {
          const settings = await this.settings.get();
          await reply(ctx, `UFs atuais: ${settings.filters.states.join(', ') || 'todas'}\nPara mudar: /ufs SP MG (ou /ufs todas)`);
          return;
        }

        const clear = args.length === 1 && (args[0] === 'TODAS' || args[0] === 'TODOS');
        const invalid = args.filter((state) => !STATES.includes(state));
        if (!clear && invalid.length > 0) {
          await reply(ctx, `UF não reconhecida: ${escapeHtml(invalid.join(', '))}`);
          return;
        }

        const settings = await this.settings.updateFilters((filters) => ({ ...filters, states: clear ? [] : [...new Set(args)] }));
        await reply(ctx, `Pronto. UFs: ${settings.filters.states.join(', ') || 'todas'}`);
      }),
    );

    bot.command('cidade', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = ctx.match.trim();
        if (!query) {
          await reply(ctx, 'Use assim: /cidade Jandira (ou /cidade Jandira SP quando o nome existir em mais de uma UF)');
          return;
        }

        const options = searchMunicipalities(query, 8);
        const exact = options.filter((option) => normalize(option.name) === normalize(query.replace(/[\s/,-]+[a-zA-Z]{2}$/, '')));

        // só adiciona quando não tem dúvida; senão mostra as opções
        const picked = exact.length === 1 ? exact[0] : options.length === 1 ? options[0] : null;
        if (picked === null) {
          const suggestions = (exact.length > 1 ? exact : options).map((option) => `/cidade ${option.name} ${option.state}`);
          await reply(
            ctx,
            suggestions.length > 0 ? `Qual delas?\n${escapeHtml(suggestions.join('\n'))}` : 'Não achei essa cidade na lista do IBGE.',
          );
          return;
        }

        const city = formatCity(picked);
        const settings = await this.settings.updateFilters((filters) => ({
          ...filters,
          cities: filters.cities.includes(city) ? filters.cities : [...filters.cities, city],
        }));
        await reply(ctx, `Cidade adicionada: ${escapeHtml(city)}\nCidades: ${escapeHtml(settings.filters.cities.join(', '))}`);
      }),
    );

    bot.command('semcidade', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = normalize(ctx.match.trim().replace(/[\s/,-]+[a-zA-Z]{2}$/, ''));
        const current = (await this.settings.get()).filters.cities;
        const removed = current.filter((city) => normalize(city.split('/')[0]) === query || normalize(city) === normalize(ctx.match));

        if (!query || removed.length === 0) {
          await reply(ctx, `Cidades atuais: ${escapeHtml(current.join(', ') || 'nenhuma')}\nUse assim: /semcidade Jandira`);
          return;
        }

        const settings = await this.settings.updateFilters((filters) => ({
          ...filters,
          cities: filters.cities.filter((city) => !removed.includes(city)),
        }));
        await reply(ctx, `Removida: ${escapeHtml(removed.join(', '))}\nCidades: ${escapeHtml(settings.filters.cities.join(', ') || 'nenhuma')}`);
      }),
    );

    bot.command('abertas', (ctx) =>
      this.approvedOnly(ctx, async () => {
        const settings = await this.settings.get();
        const openings = await this.openings.listMatching(settings.filters);
        await this.replyList(ctx, `<b>${openings.length} vaga(s) aberta(s) nos filtros</b>`, openings.map(formatOpeningLine));
      }),
    );

    bot.command('buscar', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = ctx.match.trim();
        if (!query) {
          await reply(ctx, 'Use assim: /buscar matemática (ou o nome de uma cidade, órgão etc.)');
          return;
        }

        const openings = await this.openings.search(query);
        await this.replyList(ctx, `<b>${openings.length} vaga(s) aberta(s) com "${escapeHtml(query)}"</b>`, openings.map(formatOpeningLine));
      }),
    );

    bot.command('pausar', (ctx) =>
      this.approvedOnly(ctx, async () => {
        await this.settings.update({ enabled: false });
        await reply(ctx, 'Avisos pausados. Use /retomar para voltar.');
      }),
    );

    bot.command('retomar', (ctx) =>
      this.approvedOnly(ctx, async () => {
        await this.settings.update({ enabled: true });
        await reply(ctx, 'Avisos ligados de novo.');
      }),
    );
  }

  // os comandos só funcionam em chats aprovados no site
  private async approvedOnly(ctx: Context, action: () => Promise<unknown>) {

    const chat = ctx.chat ? await this.prisma.telegramChat.findUnique({ where: { chatId: BigInt(ctx.chat.id) } }) : null;
    if (!chat?.approved) {
      await reply(ctx, 'Este chat ainda não foi aprovado. Mande /start e aprove no site, na aba Bot do Telegram.');
      return;
    }

    await action();
  }

  private async replyList(ctx: Context, title: string, lines: string[]) {

    if (lines.length === 0) {
      await reply(ctx, `${title}\nNada por enquanto.`);
      return;
    }

    const shown = lines.slice(0, MAX_LIST);
    if (lines.length > MAX_LIST) {
      shown.push(`… e mais ${lines.length - MAX_LIST}. A lista completa está no site.`);
    }

    for (const chunk of chunkLines([title, ...shown])) {
      await reply(ctx, chunk);
    }
  }
}

function chatName(ctx: Context): string {

  const chat = ctx.chat;
  if (!chat) {
    return 'desconhecido';
  }

  if ('title' in chat && chat.title) {
    return chat.title;
  }

  const person = [ctx.from?.first_name, ctx.from?.last_name].filter(Boolean).join(' ');

  return person || ctx.from?.username || String(chat.id);
}

function reply(ctx: Context, text: string) {
  return ctx.reply(text, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
}
