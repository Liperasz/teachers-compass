import { OpeningView } from './opening';
import { SUBJECT_LABELS } from './subjects';
import { normalize } from './text';

// palavras de cada classificação, para a busca achar "efetivo" mesmo quando o anúncio só diz "concurso"
const KIND_WORDS = {
  permanent: 'efetivo concurso',
  temporary: 'temporario processo seletivo selecao substituto',
  unknown: '',
};

const LEVEL_WORDS = {
  basic: 'educacao basica',
  higher: 'ensino superior universidade',
  unknown: '',
};

// texto em que a busca livre procura: anúncio + local + classificação
export function searchableText(opening: OpeningView): string {

  return normalize(
    [
      opening.title,
      opening.organization,
      opening.position,
      opening.educationLevel ?? '',
      opening.cities.join(' '),
      opening.state,
      opening.statewide ? 'todo o estado estadual' : '',
      KIND_WORDS[opening.kind],
      LEVEL_WORDS[opening.level],
      opening.subjects.map((subject) => SUBJECT_LABELS[subject] ?? '').join(' '),
    ].join(' '),
  );
}

// todas as palavras da busca precisam aparecer (sem acento e sem diferença de maiúsculas)
export function matchesSearch(opening: OpeningView, query: string): boolean {

  const words = normalize(query).split(' ').filter(Boolean);
  if (words.length === 0) {
    return true;
  }

  const text = searchableText(opening);

  return words.every((word) => text.includes(word));
}
