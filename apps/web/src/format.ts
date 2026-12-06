import type { OpeningView } from './api';

export const KIND_LABELS = { permanent: 'Efetivo', temporary: 'Temporário', unknown: 'Tipo não identificado' };
export const LEVEL_LABELS = { basic: 'Educação básica', higher: 'Ensino superior', unknown: 'Nível não identificado' };

export function formatMoney(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

// "2027-01-04" -> "04/01"
export function shortDate(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

export function formatDateTime(iso: string): string {

  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function todayIso(): string {
  return new Date().toLocaleDateString('sv-SE');
}

// dias até o fim das inscrições (0 = encerra hoje, negativo = encerrado)
export function daysLeft(registrationEnd: string | null, today = todayIso()): number | null {

  if (registrationEnd === null) {
    return null;
  }

  const diff = Date.parse(`${registrationEnd}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);

  return Math.round(diff / 86_400_000);
}

export function daysLabel(days: number): string {

  if (days < 0) {
    return 'encerrado';
  }
  if (days === 0) {
    return 'último dia';
  }

  return days === 1 ? 'falta 1 dia' : `faltam ${days} dias`;
}

// local da vaga para mostrar em destaque; "unknown" quando não deu para saber a cidade
export function placeOf(opening: OpeningView): { text: string; unknown: boolean } {

  if (opening.statewide) {
    return { text: `Todo o estado (${opening.state})`, unknown: false };
  }

  if (opening.cities.length === 0) {
    return { text: `${opening.state}, cidade não identificada`, unknown: true };
  }

  return { text: `${opening.cities.join(', ')} (${opening.state})`, unknown: false };
}

// faixas de prazo que separam a lista quando ela está ordenada por prazo
export function deadlineBand(days: number | null): string {

  if (days === null) {
    return 'Sem prazo informado';
  }
  if (days < 0) {
    return 'Inscrições encerradas';
  }
  if (days <= 7) {
    return 'Encerra nos próximos 7 dias';
  }
  if (days <= 30) {
    return 'Encerra em até um mês';
  }

  return 'Encerra depois de um mês';
}
