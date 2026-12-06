import { Injectable, Logger } from '@nestjs/common';
import { Opening } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { dateToIso, isoToDate } from '../shared/dates';
import { isStatewide } from './classifier';
import { findCities } from './municipalities';
import { findSubjects } from '../shared/subjects';
import { PCI_URL, ParsedOpening, parsePciDetail, parsePciPage } from './pci-parser';

export type CollectTrigger = 'schedule' | 'site' | 'manual';

export interface CollectResult {
  ok: boolean;
  // primeira coleta da história: tudo seria "novo", então não vira aviso
  firstRun: boolean;
  created: Opening[];
  // vagas que já foram avisadas e tiveram o prazo prorrogado
  extended: Opening[];
}

// identifica o projeto para a fonte (pedido de boa educação: poucas requisições por dia)
const USER_AGENT = 'teachers-compass/1.0 (uso pessoal; poucas coletas por dia)';

// intervalo entre as páginas de anúncio lidas em sequência, para não sobrecarregar o PCI
const DETAIL_DELAY_MS = 1500;
// vagas novas lidas antes de avisar; o que passar disso fica para a fila em segundo plano
const INLINE_DETAIL_LIMIT = 40;

@Injectable()
export class CollectorService {

  private readonly logger = new Logger(CollectorService.name);
  private running: Promise<CollectResult> | null = null;
  private backlogRunning = false;
  private listeners: ((result: CollectResult) => Promise<void>)[] = [];

  constructor(private readonly prisma: PrismaService) {}

  // quem quer saber das vagas novas (o bot) se inscreve aqui
  onCollected(listener: (result: CollectResult) => Promise<void>) {
    this.listeners.push(listener);
  }

  // se já tem uma coleta rodando, quem chamar de novo espera a mesma
  collect(trigger: CollectTrigger): Promise<CollectResult> {

    if (this.running === null) {
      this.running = this.run(trigger).finally(() => {
        this.running = null;
      });
    }

    return this.running;
  }

  // coleta só se a última que deu certo for mais velha que maxAgeMs (cache do site)
  async ensureFresh(maxAgeMs: number): Promise<void> {

    const last = await this.prisma.collectionRun.findFirst({
      where: { error: null, finishedAt: { not: null } },
      orderBy: { startedAt: 'desc' },
    });

    if (last === null || Date.now() - last.startedAt.getTime() > maxAgeMs) {
      await this.collect('site');
    }
  }

  private async run(trigger: CollectTrigger): Promise<CollectResult> {

    const previousSuccess = await this.prisma.collectionRun.count({ where: { error: null, finishedAt: { not: null } } });
    const run = await this.prisma.collectionRun.create({ data: { source: 'pci', trigger } });

    try {

      const parsed = parsePciPage(await this.download());
      if (parsed.length === 0) {
        throw new Error('A página do PCI veio sem nenhum anúncio (o layout pode ter mudado).');
      }

      const firstRun = previousSuccess === 0;
      const saved = await this.save(parsed);

      // as vagas novas já vão com a cidade da página do anúncio antes de virar aviso
      const created = firstRun
        ? saved.created
        : [...(await this.enrich(saved.created.slice(0, INLINE_DETAIL_LIMIT))), ...saved.created.slice(INLINE_DETAIL_LIMIT)];
      const extended = saved.extended;

      await this.prisma.collectionRun.update({
        where: { id: run.id },
        data: { finishedAt: new Date(), found: parsed.length, newCount: created.length },
      });
      this.logger.log(`coleta (${trigger}): ${parsed.length} encontradas, ${created.length} novas`);

      const result: CollectResult = { ok: true, firstRun, created, extended };
      for (const listener of this.listeners) {
        await listener(result).catch((error) => this.logger.error(`falha ao avisar: ${error}`));
      }

      void this.enrichBacklog();

      return result;

    } catch (error) {

      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.collectionRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), error: message } });
      this.logger.error(`coleta (${trigger}) falhou: ${message}`);

      return { ok: false, firstRun: false, created: [], extended: [] };
    }
  }

  // lê, uma vez por vaga, a página do anúncio para achar a cidade que não está na listagem
  private async enrich(openings: Opening[]): Promise<Opening[]> {

    const result: Opening[] = [];

    for (const opening of openings) {

      if (opening.detailCheckedAt !== null) {
        result.push(opening);
        continue;
      }

      result.push(await this.enrichOne(opening));
      await sleep(DETAIL_DELAY_MS);
    }

    return result;
  }

  private async enrichOne(opening: Opening): Promise<Opening> {

    try {

      const detail = parsePciDetail(await this.download(opening.externalId));
      const current = Array.isArray(opening.cities) ? (opening.cities as string[]) : [];

      // junta o que a listagem já achou, a cidade do mapa do PCI e as cidades citadas no resumo
      // (estadual vale para a UF inteira: a cidade da página seria só a sede da secretaria)
      const fromMap = detail.city ? findCities(detail.city, opening.state) : [];
      const fromText = findCities(detail.description, opening.state);
      const cities = isStatewide(opening.title, opening.organization) ? current : [...new Set([...current, ...fromMap, ...fromText])];

      // as disciplinas aparecem na lista de cargos do texto completo
      const subjects = findSubjects(`${opening.title} ${opening.position} ${detail.description} ${detail.body}`);

      return this.prisma.opening.update({
        where: { id: opening.id },
        data: { cities, subjects, detailCheckedAt: new Date() },
      });

    } catch (error) {

      // anúncio removido não volta: marca como lido; outros erros tentam de novo na próxima coleta
      const gone = error instanceof Error && /respondeu 404|respondeu 410/.test(error.message);
      this.logger.warn(`não consegui ler ${opening.externalId}: ${error}`);

      return gone
        ? this.prisma.opening.update({ where: { id: opening.id }, data: { detailCheckedAt: new Date() } })
        : opening;
    }
  }

  // vagas antigas que ainda não tiveram a página lida (ex.: as da primeira coleta), uma por vez
  private async enrichBacklog() {

    if (this.backlogRunning) {
      return;
    }

    this.backlogRunning = true;
    try {

      const pending = await this.prisma.opening.findMany({
        where: { active: true, detailCheckedAt: null },
        orderBy: { registrationEnd: 'asc' },
      });
      if (pending.length > 0) {
        this.logger.log(`lendo a página de ${pending.length} anúncios para achar a cidade`);
        await this.enrich(pending);
        this.logger.log('páginas dos anúncios lidas');
      }

    } catch (error) {
      this.logger.error(`fila das páginas parou: ${error}`);
    } finally {
      this.backlogRunning = false;
    }
  }

  private async download(url = PCI_URL): Promise<string> {

    const response = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' },
      signal: AbortSignal.timeout(30_000),
    });

    if (!response.ok) {
      throw new Error(`PCI respondeu ${response.status}`);
    }

    return response.text();
  }

  // upsert pelo link do anúncio; o que sumiu da página fica inativo
  private async save(parsed: ParsedOpening[]) {

    const now = new Date();
    const existing = await this.prisma.opening.findMany({ where: { source: 'pci' } });
    const byExternalId = new Map(existing.map((opening) => [opening.externalId, opening]));
    const created: Opening[] = [];
    const extended: Opening[] = [];

    for (const item of parsed) {

      const data = {
        title: item.title,
        organization: item.organization,
        position: item.position,
        state: item.state,
        cities: item.cities,
        vacancies: item.vacancies,
        maxSalary: item.maxSalary,
        educationLevel: item.educationLevel,
        registrationText: item.registrationText,
        registrationStart: isoToDate(item.registrationStart),
        registrationEnd: isoToDate(item.registrationEnd),
        kind: item.kind,
        level: item.level,
        active: true,
        lastSeenAt: now,
      };

      const current = byExternalId.get(item.externalId);
      if (current === undefined) {
        // a listagem só dá a manchete e o cargo; a página do anúncio completa as áreas depois
        const subjects = findSubjects(`${item.title} ${item.position}`);
        created.push(await this.prisma.opening.create({ data: { ...data, subjects, source: 'pci', externalId: item.externalId } }));
        continue;
      }

      // mantém as cidades que vieram da página do anúncio (a listagem sozinha acha menos)
      const currentCities = Array.isArray(current.cities) ? (current.cities as string[]) : [];
      const cities = [...new Set([...item.cities, ...currentCities])];
      const updated = await this.prisma.opening.update({ where: { id: current.id }, data: { ...data, cities } });

      // prorrogação: o prazo novo passou do que estava valendo quando o bot avisou
      const notifiedEnd = dateToIso(current.notifiedRegistrationEnd);
      if (notifiedEnd !== null && item.registrationEnd !== null && item.registrationEnd > notifiedEnd) {
        extended.push(updated);
      }
    }

    const seen = parsed.map((item) => item.externalId);
    await this.prisma.opening.updateMany({
      where: { source: 'pci', active: true, externalId: { notIn: seen } },
      data: { active: false },
    });

    return { created, extended };
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
