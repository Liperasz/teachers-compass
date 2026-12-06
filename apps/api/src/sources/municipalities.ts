import { escapeRegExp, normalize } from '../shared/text';
import municipalitiesByState from './municipalities.json';

export interface Municipality {
  name: string;
  state: string;
}

// lista oficial do IBGE (5.571 municípios), agrupada por UF
const BY_STATE = municipalitiesByState as Record<string, string[]>;

export const STATES = Object.keys(BY_STATE);

export const MUNICIPALITIES: Municipality[] = Object.entries(BY_STATE).flatMap(([state, names]) =>
  names.map((name) => ({ name, state })),
);

// nomes de cidades que também são palavras comuns em manchete e dariam falso positivo
const AMBIGUOUS_NAMES = new Set(['professor', 'educacao', 'concurso', 'vitoria', 'esperanca', 'planalto', 'salto', 'reserva']);

// manchetes que escrevem o nome de outro jeito (grafia antiga, hífen, apelido): "texto/UF" -> nome oficial
const ALIASES: Record<string, string> = {
  'luiz antonio/SP': 'Luís Antônio',
  'santana do livramento/RS': "Sant'Ana do Livramento",
  'sao caetano/PE': 'São Caitano',
};

interface CityPattern {
  officialName: string;
  normalizedName: string;
  pattern: RegExp;
}

// compila uma regex por município uma vez só (por UF), com borda de palavra para não casar pedaços de nomes
const patternsByState = new Map<string, CityPattern[]>();

function patternsFor(state: string): CityPattern[] {

  let patterns = patternsByState.get(state);
  if (patterns === undefined) {

    const entries: [string, string][] = (BY_STATE[state] ?? []).map((name) => [name, name]);
    for (const [alias, officialName] of Object.entries(ALIASES)) {
      const [aliasName, aliasState] = alias.split('/');
      if (aliasState === state) {
        entries.push([aliasName, officialName]);
      }
    }

    patterns = entries.map(([name, officialName]) => {
      const normalizedName = normalize(name);
      return {
        officialName,
        normalizedName,
        pattern: new RegExp(`(?<![a-z0-9])${escapeRegExp(normalizedName)}(?![a-z0-9])`),
      };
    });
    patternsByState.set(state, patterns);
  }

  return patterns;
}

const STATE_NAMES: Record<string, string> = {
  AC: 'acre', AL: 'alagoas', AM: 'amazonas', AP: 'amapa', BA: 'bahia', CE: 'ceara', DF: 'distrito federal',
  ES: 'espirito santo', GO: 'goias', MA: 'maranhao', MG: 'minas gerais', MS: 'mato grosso do sul',
  MT: 'mato grosso', PA: 'para', PB: 'paraiba', PE: 'pernambuco', PI: 'piaui', PR: 'parana',
  RJ: 'rio de janeiro', RN: 'rio grande do norte', RO: 'rondonia', RR: 'roraima', RS: 'rio grande do sul',
  SC: 'santa catarina', SE: 'sergipe', SP: 'sao paulo', TO: 'tocantins',
};

// tira o nome do estado quando ele faz parte do nome da instituição
// ("Universidade de São Paulo", "Universidade Federal do Amapá"), senão vira a cidade homônima
function removeInstitutionStateName(text: string, state: string): string {

  const stateName = STATE_NAMES[state];
  if (stateName === undefined) {
    return text;
  }

  const pattern = new RegExp(
    `(universidade|instituto|faculdade|estado|federal|estadual|tecnologica|secretaria de estado)[a-z ,]{0,70}? d[aeo]s? ${escapeRegExp(stateName)}(?![a-z])`,
    'g',
  );

  return text.replace(pattern, ' ');
}

// procura os municípios daquela UF citados no texto (manchete + órgão)
export function findCities(text: string, state: string): string[] {

  const normalizedText = removeInstitutionStateName(normalize(text), state);
  const names = patternsFor(state)
    .filter((city) => !AMBIGUOUS_NAMES.has(city.normalizedName) && city.pattern.test(normalizedText))
    .map((city) => city.officialName);
  const unique = [...new Set(names)];

  // descarta nomes contidos em outros achados (ex.: "Rio Branco" dentro de "Rio Branco do Sul")
  return unique.filter(
    (name) => !unique.some((other) => other !== name && normalize(other).includes(normalize(name))),
  );
}

// sugestões para o site e para o bot: aceita "Jandira", "jandira sp" ou "Jandira/SP"
export function searchMunicipalities(query: string, limit = 10): Municipality[] {

  const match = query.trim().match(/^(.*?)[\s/,-]+([a-zA-Z]{2})$/);
  const state = match && STATES.includes(match[2].toUpperCase()) ? match[2].toUpperCase() : null;
  const name = normalize(state ? match![1] : query);
  if (name.length === 0) {
    return [];
  }

  const candidates = MUNICIPALITIES.filter((municipality) => state === null || municipality.state === state);
  const exact = candidates.filter((municipality) => normalize(municipality.name) === name);
  const prefix = candidates.filter(
    (municipality) => normalize(municipality.name).startsWith(name) && !exact.includes(municipality),
  );
  const partial = candidates.filter(
    (municipality) =>
      normalize(municipality.name).includes(name) && !exact.includes(municipality) && !prefix.includes(municipality),
  );

  return [...exact, ...prefix, ...partial].slice(0, limit);
}

export function formatCity(municipality: Municipality): string {
  return `${municipality.name}/${municipality.state}`;
}
