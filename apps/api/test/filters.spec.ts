import { DEFAULT_FILTERS, matchesFilters } from '../src/shared/filters';
import { OpeningView } from '../src/shared/opening';

const base: OpeningView = {
  id: 1,
  source: 'pci',
  url: 'https://exemplo',
  title: 'Prefeitura de Jandira - SP abre concurso para professor de matemática',
  organization: 'Prefeitura de Jandira',
  position: 'Professor',
  state: 'SP',
  cities: ['Jandira'],
  subjects: ['math'],
  statewide: false,
  vacancies: 3,
  maxSalary: 5000,
  educationLevel: 'Superior',
  registrationText: '04/01/2027',
  registrationStart: null,
  registrationEnd: '2027-01-04',
  kind: 'permanent',
  level: 'basic',
  firstSeenAt: '2026-12-06T10:00:00.000Z',
};

describe('matchesFilters', () => {

  it('área: precisa ter uma das escolhidas, e a não identificada passa', () => {
    const filters = { ...DEFAULT_FILTERS, subjects: ['math', 'english'] };
    expect(matchesFilters(base, filters)).toBe(true);
    expect(matchesFilters({ ...base, subjects: ['history'] }, filters)).toBe(false);
    expect(matchesFilters({ ...base, subjects: [] }, filters)).toBe(true);
  });

  it('sem filtro passa tudo', () => {
    expect(matchesFilters(base, DEFAULT_FILTERS)).toBe(true);
  });

  it('UFs e cidades somam', () => {
    const filters = { ...DEFAULT_FILTERS, states: ['MG'], cities: ['Jandira/SP'] };
    expect(matchesFilters(base, filters)).toBe(true);
    expect(matchesFilters({ ...base, cities: ['Barueri'] }, filters)).toBe(false);
    expect(matchesFilters({ ...base, state: 'MG', cities: ['Uberaba'] }, filters)).toBe(true);
  });

  it('cidade não identificada passa se a UF é de uma cidade escolhida', () => {
    const filters = { ...DEFAULT_FILTERS, cities: ['Jandira/SP'] };
    expect(matchesFilters({ ...base, cities: [] }, filters)).toBe(true);
    expect(matchesFilters({ ...base, cities: [], state: 'RJ' }, filters)).toBe(false);
  });

  it('tipo e nível não identificados passam', () => {
    const filters = { ...DEFAULT_FILTERS, kinds: ['temporary' as const], levels: ['higher' as const] };
    expect(matchesFilters(base, filters)).toBe(false);
    expect(matchesFilters({ ...base, kind: 'unknown', level: 'unknown' }, filters)).toBe(true);
  });

  it('salário e palavras', () => {
    expect(matchesFilters(base, { ...DEFAULT_FILTERS, minSalary: 6000 })).toBe(false);
    expect(matchesFilters({ ...base, maxSalary: null }, { ...DEFAULT_FILTERS, minSalary: 6000 })).toBe(true);
    expect(matchesFilters(base, { ...DEFAULT_FILTERS, includeWords: ['Matemática'] })).toBe(true);
    expect(matchesFilters(base, { ...DEFAULT_FILTERS, excludeWords: ['matematica'] })).toBe(false);
  });
});
