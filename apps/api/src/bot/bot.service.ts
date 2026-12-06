import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Bot, Context, InlineKeyboard } from 'grammy';
import { PrismaService } from '../prisma/prisma.service';
import { OpeningsService } from '../openings/openings.service';
import { SettingsService } from '../settings/settings.service';
import { STATES, formatCity, searchMunicipalities } from '../sources/municipalities';
import { normalize } from '../shared/text';
import { HELP_TEXT, chunkLines, daysBetween, escapeHtml, formatFilters, formatOpeningLine, subjectNames } from './messages';
import { SUBJECTS, findSubjectByName } from '../shared/subjects';
import { validReminder } from '../settings/settings.service';

// prefixos dos botões (o Telegram aceita até 64 bytes no callback_data)
const ADD_CITY = 'c+:';
const REMOVE_CITY = 'c-:';
const TOGGLE_SUBJECT = 's:';

// o Telegram só deixa o bot apagar mensagens das últimas 48 horas
const CLEAR_MAX_MESSAGES = 2000;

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
        { command: 'open', description: 'Vagas abertas que passam nos filtros' },
        { command: 'soon', description: 'Vagas que encerram nos próximos 7 dias' },
        { command: 'search', description: 'Procura nas vagas abertas' },
        { command: 'filters', description: 'Mostra os filtros atuais' },
        { command: 'states', description: 'Define as UFs (ex.: /states SP MG)' },
        { command: 'city', description: 'Adiciona uma cidade' },
        { command: 'remove_city', description: 'Remove uma cidade' },
        { command: 'subjects', description: 'Escolhe as áreas (matemática, inglês...)' },
        { command: 'reminder', description: 'Dias de antecedência do lembrete de prazo' },
        { command: 'pause', description: 'Para os avisos' },
        { command: 'resume', description: 'Volta os avisos' },
        { command: 'clear', description: 'Apaga as mensagens desta conversa' },
        { command: 'help', description: 'Lista os comandos' },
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

    bot.command('help', (ctx) => this.approvedOnly(ctx, () => reply(ctx, HELP_TEXT)));

    bot.command('filters', (ctx) =>
      this.approvedOnly(ctx, async () => {
        const settings = await this.settings.get();
        await reply(ctx, formatFilters(settings.filters, settings.enabled, settings.reminderDays));
      }),
    );

    bot.command('states', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const args = ctx.match.trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
        if (args.length === 0) {
          const settings = await this.settings.get();
          await reply(ctx, `UFs atuais: ${settings.filters.states.join(', ') || 'todas'}\nPara mudar: /states SP MG (ou /states all para todas)`);
          return;
        }

        const clear = args.length === 1 && ['ALL', 'TODAS', 'TODOS'].includes(args[0]);
        const invalid = args.filter((state) => !STATES.includes(state));
        if (!clear && invalid.length > 0) {
          await reply(ctx, `UF não reconhecida: ${escapeHtml(invalid.join(', '))}`);
          return;
        }

        const settings = await this.settings.updateFilters((filters) => ({ ...filters, states: clear ? [] : [...new Set(args)] }));
        await reply(ctx, `Pronto. UFs: ${settings.filters.states.join(', ') || 'todas'}`);
      }),
    );

    bot.command('city', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = ctx.match.trim();
        if (!query) {
          await reply(ctx, 'Use assim: /city Jandira (ou /city Jandira SP quando o nome existir em mais de uma UF)');
          return;
        }

        const options = searchMunicipalities(query, 8);
        const exact = options.filter((option) => normalize(option.name) === normalize(query.replace(/[\s/,-]+[a-zA-Z]{2}$/, '')));

        // só adiciona quando não tem dúvida; senão mostra as opções como botões
        const picked = exact.length === 1 ? exact[0] : options.length === 1 ? options[0] : null;
        if (picked === null) {

          const suggestions = exact.length > 1 ? exact : options;
          if (suggestions.length === 0) {
            await reply(ctx, 'Não achei essa cidade na lista do IBGE. Confira a grafia (acentos não importam).');
            return;
          }

          const keyboard = new InlineKeyboard();
          suggestions.forEach((option, index) => {
            keyboard.text(`${option.name} (${option.state})`, `${ADD_CITY}${formatCity(option)}`);
            if (index % 2 === 1) {
              keyboard.row();
            }
          });
          await ctx.reply('Qual delas?', { reply_markup: keyboard });
          return;
        }

        await reply(ctx, await this.addCity(formatCity(picked)));
      }),
    );

    bot.command('remove_city', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = normalize(ctx.match.trim().replace(/[\s/,-]+[a-zA-Z]{2}$/, ''));
        const current = (await this.settings.get()).filters.cities;
        const removed = current.filter((city) => normalize(city.split('/')[0]) === query || normalize(city) === normalize(ctx.match));

        if (removed.length === 0) {

          if (current.length === 0) {
            await reply(ctx, 'Não tem nenhuma cidade nos filtros. Use /city Nome para adicionar.');
            return;
          }

          // sem nome (ou nome que não está na lista): mostra as cidades atuais como botões
          const keyboard = new InlineKeyboard();
          current.forEach((city, index) => {
            keyboard.text(`✕ ${city.replace('/', ' ')}`, `${REMOVE_CITY}${city}`);
            if (index % 2 === 1) {
              keyboard.row();
            }
          });
          await ctx.reply('Qual cidade tirar?', { reply_markup: keyboard });
          return;
        }

        await reply(ctx, await this.removeCities(removed));
      }),
    );

    bot.command('open', (ctx) =>
      this.approvedOnly(ctx, async () => {
        const settings = await this.settings.get();
        const openings = await this.openings.listMatching(settings.filters);
        await this.replyList(ctx, `<b>${openings.length} vaga(s) aberta(s) nos filtros</b>`, openings.map(formatOpeningLine));
      }),
    );

    bot.command('search', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const query = ctx.match.trim();
        if (!query) {
          await reply(ctx, 'Use assim: /search matemática (ou o nome de uma cidade, órgão etc.)');
          return;
        }

        const openings = await this.openings.search(query);
        await this.replyList(ctx, `<b>${openings.length} vaga(s) aberta(s) com "${escapeHtml(query)}"</b>`, openings.map(formatOpeningLine));
      }),
    );

    bot.command('soon', (ctx) =>
      this.approvedOnly(ctx, async () => {
        const settings = await this.settings.get();
        const openings = (await this.openings.listMatching(settings.filters)).filter(
          (opening) => opening.registrationEnd !== null && daysBetween(opening.registrationEnd) <= 7,
        );
        await this.replyList(ctx, `<b>${openings.length} vaga(s) encerrando em até 7 dias</b>`, openings.map(formatOpeningLine));
      }),
    );

    bot.command('reminder', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const arg = ctx.match.trim().toLowerCase();
        const days = arg === 'off' || arg === 'desligar' ? 0 : Number(arg);

        if (!arg || !validReminder(days)) {
          const settings = await this.settings.get();
          await reply(
            ctx,
            `Lembrete atual: ${settings.reminderDays > 0 ? `${settings.reminderDays} dia(s) antes do fim das inscrições` : 'desligado'}.\n` +
              'Para mudar: /reminder 3 (de 1 a 15 dias) ou /reminder 0 para desligar.',
          );
          return;
        }

        await this.settings.update({ reminderDays: days });
        await reply(
          ctx,
          days > 0
            ? `Pronto: lembro ${days} dia(s) antes do fim das inscrições das vagas que já te mandei.`
            : 'Lembrete de prazo desligado.',
        );
      }),
    );

    // botões das listas de cidades
    bot.callbackQuery(new RegExp(`^${ADD_CITY.replace('+', '\\+')}(.+)$`), (ctx) =>
      this.approvedOnly(ctx, async () => {
        await ctx.answerCallbackQuery();
        await ctx.editMessageText(await this.addCity(ctx.match[1]), { parse_mode: 'HTML' });
      }),
    );

    bot.callbackQuery(new RegExp(`^${REMOVE_CITY}(.+)$`), (ctx) =>
      this.approvedOnly(ctx, async () => {
        await ctx.answerCallbackQuery();
        await ctx.editMessageText(await this.removeCities([ctx.match[1]]), { parse_mode: 'HTML' });
      }),
    );

    bot.command('subjects', (ctx) =>
      this.approvedOnly(ctx, async () => {

        const arg = ctx.match.trim();
        if (arg) {

          const keys = parseSubjects(arg);
          if (keys === null) {
            await reply(ctx, 'Não reconheci alguma das áreas. Use /subjects sem nada para escolher nos botões.');
            return;
          }

          await this.settings.updateFilters((filters) => ({ ...filters, subjects: keys }));
        }

        const settings = await this.settings.get();
        await ctx.reply(subjectsText(settings.filters.subjects), {
          parse_mode: 'HTML',
          reply_markup: subjectsKeyboard(settings.filters.subjects),
        });
      }),
    );

    bot.callbackQuery(new RegExp(`^${TOGGLE_SUBJECT}(\\*|[a-z]+)$`), (ctx) =>
      this.approvedOnly(ctx, async () => {

        const key = ctx.match[1];
        const settings = await this.settings.updateFilters((filters) => ({
          ...filters,
          subjects: key === '*' ? [] : filters.subjects.includes(key) ? filters.subjects.filter((item) => item !== key) : [...filters.subjects, key],
        }));

        await ctx.answerCallbackQuery();
        await ctx.editMessageText(subjectsText(settings.filters.subjects), {
          parse_mode: 'HTML',
          reply_markup: subjectsKeyboard(settings.filters.subjects),
        });
      }),
    );

    // apaga de trás para frente, a partir do próprio /clear, em lotes de 100
    bot.command('clear', async (ctx) => {

      const chatId = ctx.chat.id;
      let last = ctx.message?.message_id ?? 0;
      const first = Math.max(1, last - CLEAR_MAX_MESSAGES);

      while (last >= first) {

        const ids = Array.from({ length: Math.min(100, last - first + 1) }, (_, index) => last - index);
        last -= ids.length;

        try {
          await ctx.api.deleteMessages(chatId, ids);
        } catch {

          // o lote chegou nas mensagens antigas demais: tenta uma por uma e para por aqui
          for (const id of ids) {
            await ctx.api.deleteMessage(chatId, id).catch(() => undefined);
          }
          break;
        }
      }
    });

    bot.command('pause', (ctx) =>
      this.approvedOnly(ctx, async () => {
        await this.settings.update({ enabled: false });
        await reply(ctx, 'Avisos pausados. Use /resume para voltar.');
      }),
    );

    bot.command('resume', (ctx) =>
      this.approvedOnly(ctx, async () => {
        await this.settings.update({ enabled: true });
        await reply(ctx, 'Avisos ligados de novo.');
      }),
    );
  }

  private async addCity(city: string): Promise<string> {

    const settings = await this.settings.updateFilters((filters) => ({
      ...filters,
      cities: filters.cities.includes(city) ? filters.cities : [...filters.cities, city],
    }));

    return `Cidade adicionada: ${escapeHtml(city)}\nCidades: ${escapeHtml(settings.filters.cities.join(', '))}`;
  }

  private async removeCities(removed: string[]): Promise<string> {

    const settings = await this.settings.updateFilters((filters) => ({
      ...filters,
      cities: filters.cities.filter((city) => !removed.includes(city)),
    }));

    return `Removida: ${escapeHtml(removed.join(', '))}\nCidades: ${escapeHtml(settings.filters.cities.join(', ') || 'nenhuma')}`;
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

function subjectsText(selected: string[]): string {

  const names = subjectNames(selected);

  return [
    `<b>Áreas:</b> ${names.length > 0 ? escapeHtml(names.join(', ')) : 'todas'}`,
    'Toque para marcar ou desmarcar. Vaga sem área identificada também chega.',
  ].join('\n');
}

function subjectsKeyboard(selected: string[]): InlineKeyboard {

  const keyboard = new InlineKeyboard();
  SUBJECTS.forEach((subject, index) => {
    keyboard.text(`${selected.includes(subject.key) ? '✅ ' : ''}${subject.label}`, `${TOGGLE_SUBJECT}${subject.key}`);
    if (index % 2 === 1) {
      keyboard.row();
    }
  });

  return keyboard.row().text('Limpar (todas as áreas)', `${TOGGLE_SUBJECT}*`);
}

// "/subjects all" limpa; aceita nomes separados por vírgula ou espaço ("matematica, educacao fisica")
function parseSubjects(arg: string): string[] | null {

  if (['all', 'todas', 'todos'].includes(arg.toLowerCase())) {
    return [];
  }

  const byComma = arg.split(',').map((part) => findSubjectByName(part));
  if (byComma.every((subject) => subject !== null)) {
    return [...new Set(byComma.map((subject) => subject!.key))];
  }

  const bySpace = arg.split(/\s+/).map((part) => findSubjectByName(part));
  if (bySpace.every((subject) => subject !== null)) {
    return [...new Set(bySpace.map((subject) => subject!.key))];
  }

  return null;
}

function reply(ctx: Context, text: string) {
  return ctx.reply(text, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
}
