import { normalize } from './text';

export interface Subject {
  key: string;
  label: string;
  // procurado no texto sem acento e em minúsculas
  pattern: RegExp;
}

// áreas de ensino que dá para filtrar (a ordem é a dos botões no site e no bot)
export const SUBJECTS: Subject[] = [
  { key: 'early', label: 'Infantil e anos iniciais', pattern: /\bpedagog|educacao infantil|anos iniciais|series iniciais|\bpeb i\b|educacao basica i\b|polivalente|alfabetiza/ },
  { key: 'portuguese', label: 'Português', pattern: /portugues|lingua materna|literatura|redacao/ },
  { key: 'math', label: 'Matemática', pattern: /matematic/ },
  { key: 'english', label: 'Inglês', pattern: /\bingles|lingua inglesa/ },
  { key: 'spanish', label: 'Espanhol', pattern: /espanhol|lingua espanhola/ },
  { key: 'science', label: 'Ciências', pattern: /\bciencias\b(?! (biolog|soci|da comp|cont|econ|hum|exat|jur|pol|agr|da sau|farm|med|do esporte))|ciencias da natureza/ },
  { key: 'biology', label: 'Biologia', pattern: /biolog/ },
  { key: 'physics', label: 'Física', pattern: /(?<!educacao )\bfisica\b/ },
  { key: 'chemistry', label: 'Química', pattern: /quimic/ },
  { key: 'history', label: 'História', pattern: /\bhistoria\b/ },
  { key: 'geography', label: 'Geografia', pattern: /geograf/ },
  { key: 'pe', label: 'Educação Física', pattern: /educacao fisica/ },
  { key: 'arts', label: 'Artes', pattern: /\bartes?\b|teatro|\bdanca\b/ },
  { key: 'music', label: 'Música', pattern: /\bmusica\b/ },
  { key: 'philosophy', label: 'Filosofia', pattern: /filosof/ },
  { key: 'sociology', label: 'Sociologia', pattern: /sociolog|ciencias sociais/ },
  { key: 'religion', label: 'Ensino Religioso', pattern: /ensino religioso/ },
  { key: 'special', label: 'Educação Especial', pattern: /educacao especial|atendimento educacional especializado|\baee\b|educacao inclusiva|braille/ },
  { key: 'libras', label: 'Libras', pattern: /libras|lingua brasileira de sinais/ },
  { key: 'computing', label: 'Computação', pattern: /computacao|informatica|sistemas de informacao|programacao|tecnologia da informacao|ciencia de dados/ },
  { key: 'engineering', label: 'Engenharia', pattern: /engenharia(?! de software)/ },
  { key: 'business', label: 'Administração e Economia', pattern: /administracao|contabe|economia/ },
  { key: 'law', label: 'Direito', pattern: /\bdireito\b(?! (a|ao|aos|as)\b)/ },
  { key: 'health', label: 'Saúde', pattern: /enfermagem|medicina|odontolog|farmacia|fisioterap|nutricao|saude coletiva/ },
];

export const SUBJECT_LABELS: Record<string, string> = Object.fromEntries(SUBJECTS.map((subject) => [subject.key, subject.label]));

// palavras que abrem um trecho sobre cargo de professor (o resto da página fala de outros cargos)
const ANCHOR = /professor|docente|docencia|magisterio|\bareas? de\b|\bareas?:|disciplinas?\b|licenciatura|componente curricular/g;
const WINDOW = 160;

// áreas citadas logo depois de "professor", "docente", "área de"...; cada trecho para no primeiro "(" ou "."
export function findSubjects(text: string): string[] {

  const normalized = normalize(text);
  const found = new Set<string>();

  for (const match of normalized.matchAll(ANCHOR)) {

    const start = match.index + match[0].length;
    let window = normalized.slice(start, start + WINDOW);
    const stop = window.search(/[(.]/);
    if (stop >= 0) {
      window = window.slice(0, stop);
    }

    for (const subject of SUBJECTS) {
      if (subject.pattern.test(window)) {
        found.add(subject.key);
      }
    }
  }

  return SUBJECTS.map((subject) => subject.key).filter((key) => found.has(key));
}

// acha uma área pelo nome digitado no bot ("matematica", "educação física", "ingles")
export function findSubjectByName(name: string): Subject | null {

  const query = normalize(name).trim();
  if (!query) {
    return null;
  }

  return (
    SUBJECTS.find((subject) => normalize(subject.label) === query || subject.key === query) ??
    SUBJECTS.find((subject) => normalize(subject.label).startsWith(query)) ??
    SUBJECTS.find((subject) => subject.pattern.test(query)) ??
    null
  );
}
