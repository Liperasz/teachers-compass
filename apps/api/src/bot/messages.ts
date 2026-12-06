import { BotFilters } from '../shared/filters';
import { formatIsoDate, todayIso } from '../shared/dates';
import { OpeningView } from '../shared/opening';

const KIND_LABELS = { permanent: 'Efetivo', temporary: 'Temporário', unknown: 'tipo não identificado' };
const LEVEL_LABELS = { basic: 'Educação básica', higher: 'Ensino superior', unknown: 'nível não identificado' };

// o Telegram usa HTML simples; tudo que vem da fonte precisa ser escapado
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function formatMoney(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function place(opening: OpeningView): string {

  if (opening.statewide) {
    return `${opening.state} (vaga estadual, várias cidades)`;
  }

  if (opening.cities.length === 0) {
    return `${opening.state} (cidade não identificada)`;
  }

  return opening.cities.map((city) => `${city}/${opening.state}`).join(', ');
}

export function formatReminders(openings: OpeningView[]): string[] {

  const lines = openings.map((opening) => {
    const days = opening.registrationEnd ? daysBetween(opening.registrationEnd) : null;
    const when = days === 0 ? 'encerra hoje' : days === 1 ? 'encerra amanhã' : `encerra em ${days} dias`;
    return `${formatOpeningLine(opening)} · <b>${when}</b>`;
  });

  return chunkLines([`⏰ <b>Inscrições acabando</b> (vagas que você já recebeu)`, ...lines]);
}

// dias entre hoje (fuso de Brasília) e uma data AAAA-MM-DD
export function daysBetween(iso: string): number {
  return Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayIso()}T00:00:00Z`)) / 86_400_000);
}

// mensagem completa de uma vaga (aviso de vaga nova ou de prorrogação)
export function formatOpening(opening: OpeningView, type: 'new' | 'update'): string {

  const header = type === 'new' ? '🧭 <b>Vaga nova</b>' : '⏳ <b>Prazo prorrogado</b>';
  const money = [
    opening.maxSalary !== null ? `até ${formatMoney(opening.maxSalary)}` : null,
    opening.vacancies !== null ? `${opening.vacancies.toLocaleString('pt-BR')} vaga(s)` : null,
  ].filter(Boolean);
  const deadline = opening.registrationEnd
    ? `inscrições até ${formatIsoDate(opening.registrationEnd)}`
    : `inscrições: ${opening.registrationText || 'não informado'}`;

  return [
    header,
    `<b>${escapeHtml(opening.organization)}</b>`,
    escapeHtml(opening.position),
    `📍 ${escapeHtml(place(opening))}`,
    money.length > 0 ? `💰 ${money.join(' · ')}` : null,
    `🗓 ${deadline}`,
    `${KIND_LABELS[opening.kind]} · ${LEVEL_LABELS[opening.level]}`,
    `<a href="${escapeHtml(opening.url)}">Ver anúncio</a>`,
  ]
    .filter(Boolean)
    .join('\n');
}

// linha curta para listas (/abertas, /buscar e resumo)
export function formatOpeningLine(opening: OpeningView): string {

  const deadline = opening.registrationEnd ? `até ${formatIsoDate(opening.registrationEnd).slice(0, 5)}` : 'sem prazo';
  const salary = opening.maxSalary !== null ? ` · ${formatMoney(opening.maxSalary)}` : '';

  return `• <a href="${escapeHtml(opening.url)}">${escapeHtml(opening.organization)}</a> · ${escapeHtml(place(opening))} · ${deadline}${salary}`;
}

export function formatFilters(filters: BotFilters, enabled: boolean, reminderDays = 0): string {

  const list = (items: string[], empty: string) => (items.length > 0 ? escapeHtml(items.join(', ')) : empty);
  const kinds = filters.kinds.map((kind) => KIND_LABELS[kind]);
  const levels = filters.levels.map((level) => LEVEL_LABELS[level]);

  return [
    `<b>Filtros do bot</b> ${enabled ? '(avisos ligados)' : '(avisos pausados)'}`,
    `UFs: ${list(filters.states, 'todas')}`,
    `Cidades: ${list(filters.cities, 'nenhuma específica')}`,
    `Tipo: ${list(kinds, 'todos')}`,
    `Nível: ${list(levels, 'todos')}`,
    `Salário mínimo: ${filters.minSalary !== null ? formatMoney(filters.minSalary) : 'qualquer'}`,
    `Precisa ter: ${list(filters.includeWords, '-')}`,
    `Não pode ter: ${list(filters.excludeWords, '-')}`,
    `Lembrete de prazo: ${reminderDays > 0 ? `${reminderDays} dia(s) antes do fim` : 'desligado'}`,
    '',
    'UFs e cidades somam: a vaga passa se for de uma UF da lista ou de uma das cidades.',
  ].join('\n');
}

export const HELP_TEXT = [
  '<b>Comandos</b>',
  '/abertas - vagas abertas que passam nos filtros',
  '/proximas - as que encerram nos próximos 7 dias',
  '/buscar texto - procura nas vagas abertas (ignora os filtros)',
  '/filtros - mostra os filtros atuais',
  '/cidade Jandira - adiciona uma cidade (pode usar Jandira SP)',
  '/semcidade - remove uma cidade',
  '/ufs SP MG - define as UFs (/ufs todas limpa)',
  '/lembrete 2 - lembra 2 dias antes do fim das inscrições (/lembrete 0 desliga)',
  '/pausar e /retomar - param e voltam os avisos',
  '',
  'Tipo, nível, salário e palavras ficam no site, na aba Bot do Telegram.',
].join('\n');

// o Telegram aceita até 4096 caracteres por mensagem: junta linhas em blocos que cabem
export function chunkLines(lines: string[], limit = 3800): string[] {

  const chunks: string[] = [];
  let current = '';

  for (const line of lines) {
    if (current.length + line.length + 1 > limit && current.length > 0) {
      chunks.push(current);
      current = '';
    }
    current += (current ? '\n' : '') + line;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}
