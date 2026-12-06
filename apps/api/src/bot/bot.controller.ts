import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put } from '@nestjs/common';
import { OpeningsService } from '../openings/openings.service';
import { PrismaService } from '../prisma/prisma.service';
import { Settings, SettingsService } from '../settings/settings.service';
import { sanitizeFilters } from '../shared/filters';
import { todayIso } from '../shared/dates';
import { BotService } from './bot.service';

@Controller('api/bot')
export class BotController {

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly openings: OpeningsService,
    private readonly bot: BotService,
  ) {}

  @Get('status')
  status() {
    return this.bot.status();
  }

  @Get('settings')
  getSettings() {
    return this.settings.get();
  }

  @Put('settings')
  updateSettings(@Body() body: Partial<Settings>) {
    return this.settings.update(body);
  }

  // prévia com os filtros que estão na tela (ainda não salvos)
  @Post('preview')
  async preview(@Body() body: { filters?: unknown }) {

    const today = todayIso();
    const openings = await this.openings.listMatching(sanitizeFilters(body.filters));
    const newToday = openings.filter((opening) => opening.firstSeenAt.slice(0, 10) === today).length;

    return { openings, newToday };
  }

  @Get('chats')
  async chats() {

    const chats = await this.prisma.telegramChat.findMany({ orderBy: { createdAt: 'asc' } });

    return chats.map((chat) => ({ ...chat, chatId: chat.chatId.toString() }));
  }

  @Patch('chats/:chatId')
  async approve(@Param('chatId') chatId: string, @Body() body: { approved: boolean }) {

    const chat = await this.prisma.telegramChat.update({
      where: { chatId: this.parseChatId(chatId) },
      data: { approved: Boolean(body.approved) },
    });

    return { ...chat, chatId: chat.chatId.toString() };
  }

  @Delete('chats/:chatId')
  async remove(@Param('chatId') chatId: string) {

    await this.prisma.telegramChat.delete({ where: { chatId: this.parseChatId(chatId) } });

    return { ok: true };
  }

  @Post('test')
  async test() {

    const sent = await this.bot.sendToApproved('🧭 Mensagem de teste do teachers-compass. Se chegou aqui, os avisos vão chegar também.');

    return { sent: sent.length };
  }

  private parseChatId(chatId: string): bigint {

    if (!/^-?\d+$/.test(chatId)) {
      throw new NotFoundException();
    }

    return BigInt(chatId);
  }
}
