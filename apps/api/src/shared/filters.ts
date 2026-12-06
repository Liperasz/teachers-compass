import { OpeningKind, OpeningLevel, OpeningView } from './opening';
import { SUBJECT_LABELS } from './subjects';
import { normalize } from './text';

// filtros do bot (o mesmo conjunto vale para o site e para os comandos do Telegram)
export interface BotFilters {
  states: string[];
  // cidades no formato "Nome/UF", ex.: "Jandira/SP"
  cities: string[];
  kinds: Exclude<OpeningKind, 'unknown'>[];
  levels: Exclude<OpeningLevel, 'unknown'>[];
  // áreas de ensino (chaves de shared/subjects.ts)
  subjects: string[];
  minSalary: number | null;
  includeWords: string[];
  excludeWords: string[];
}

export const DEFAULT_FILTERS: BotFilters = {
  states: [],
  cities: [],
  kinds: [],
  levels: [],
  subjects: [],
  minSalary: null,
  includeWords: [],
  excludeWords: [],
};

// completa um JSON salvo (ou vindo do site) com os campos que faltarem
export function sanitizeFilters(value: unknown): BotFilters {

  const raw = (value ?? {}) as Partial<BotFilters>;
  const strings = (list: unknown) => (Array.isArray(list) ? list.filter((item) => typeof item === 'string') : []);

  return {
    states: strings(raw.states).map((state) => state.toUpperCase()),
    cities: strings(raw.cities),
    kinds: strings(raw.kinds).filter((kind) => kind === 'permanent' || kind === 'temporary') as BotFilters['kinds'],
    levels: strings(raw.levels).filter((level) => level === 'basic' || level === 'higher') as BotFilters['levels'],
    subjects: strings(raw.subjects).filter((subject) => subject in SUBJECT_LABELS),
    minSalary: typeof raw.minSalary === 'number' && raw.minSalary > 0 ? raw.minSalary : null,
    includeWords: strings(raw.includeWords).map((word) => word.trim()).filter(Boolean),
    excludeWords: strings(raw.excludeWords).map((word) => word.trim()).filter(Boolean),
  };
}

// a vaga só fica de fora quando um campo conhecido contradiz o filtro: o que não foi identificado passa
export function matchesFilters(opening: OpeningView, filters: BotFilters): boolean {

  if (!matchesLocation(opening, filters)) {
    return false;
  }

  if (filters.kinds.length > 0 && opening.kind !== 'unknown' && !filters.kinds.includes(opening.kind)) {
    return false;
  }

  if (filters.levels.length > 0 && opening.level !== 'unknown' && !filters.levels.includes(opening.level)) {
    return false;
  }

  // área não identificada passa; com área, precisa ter pelo menos uma das escolhidas
  if (filters.subjects.length > 0 && opening.subjects.length > 0 && !opening.subjects.some((subject) => filters.subjects.includes(subject))) {
    return false;
  }

  if (filters.minSalary !== null && opening.maxSalary !== null && opening.maxSalary < filters.minSalary) {
    return false;
  }

  const text = normalize(`${opening.title} ${opening.organization} ${opening.position}`);

  if (filters.includeWords.length > 0 && !filters.includeWords.some((word) => text.includes(normalize(word)))) {
    return false;
  }

  if (filters.excludeWords.some((word) => text.includes(normalize(word)))) {
    return false;
  }

  return true;
}

// UFs e cidades somam: "SC inteira + Jandira/SP" mostra as duas coisas
function matchesLocation(opening: OpeningView, filters: BotFilters): boolean {

  if (filters.states.length === 0 && filters.cities.length === 0) {
    return true;
  }

  if (filters.states.includes(opening.state)) {
    return true;
  }

  const openingCities = opening.cities.map((city) => normalize(`${city}/${opening.state}`));
  if (filters.cities.some((city) => openingCities.includes(normalize(city)))) {
    return true;
  }

  // cidade não identificada: passa se a UF é a de alguma cidade escolhida (ela confere depois)
  const cityStates = filters.cities.map((city) => city.split('/')[1]?.toUpperCase());

  return opening.cities.length === 0 && cityStates.includes(opening.state);
}
