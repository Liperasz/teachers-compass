import { matchesSearch } from '../src/shared/search';
import { OpeningView } from '../src/shared/opening';

const opening: OpeningView = {
  id: 1,
  source: 'pci',
  url: 'https://exemplo',
  title: 'Prefeitura de Terra Roxa - PR abre concurso para professores',
  organization: 'Prefeitura de Terra Roxa',
  position: 'Professor',
  state: 'PR',
  cities: ['Terra Roxa'],
  subjects: ['math'],
  statewide: false,
  vacancies: 5,
  maxSalary: 4000,
  educationLevel: 'Superior',
  registrationText: '04/01/2027',
  registrationStart: null,
  registrationEnd: '2027-01-04',
  kind: 'permanent',
  level: 'basic',
  firstSeenAt: '2026-12-06T10:00:00.000Z',
};

describe('matchesSearch', () => {

  it('acha pela classificação mesmo sem a palavra no anúncio', () => {
    expect(matchesSearch(opening, 'efetivo')).toBe(true);
    expect(matchesSearch(opening, 'Educação Básica')).toBe(true);
    expect(matchesSearch(opening, 'temporário')).toBe(false);
    expect(matchesSearch(opening, 'matemática')).toBe(true);
  });

  it('exige todas as palavras e ignora acentos', () => {
    expect(matchesSearch(opening, 'efetivo terra roxa')).toBe(true);
    expect(matchesSearch(opening, 'efetivo jandira')).toBe(false);
  });
});
