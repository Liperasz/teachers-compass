export type OpeningKind = 'permanent' | 'temporary' | 'unknown';
export type OpeningLevel = 'basic' | 'higher' | 'unknown';

// vaga já normalizada, do jeito que o site e o bot usam
export interface OpeningView {
  id: number;
  source: string;
  url: string;
  title: string;
  organization: string;
  position: string;
  state: string;
  cities: string[];
  // chaves de shared/subjects.ts; vazio = área não identificada
  subjects: string[];
  // órgão estadual: vale para a UF inteira
  statewide: boolean;
  vacancies: number | null;
  maxSalary: number | null;
  educationLevel: string | null;
  registrationText: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  kind: OpeningKind;
  level: OpeningLevel;
  firstSeenAt: string;
}
