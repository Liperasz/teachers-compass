import { OpeningKind, OpeningLevel } from '../shared/opening';
import { normalize } from '../shared/text';

const TEMPORARY_PATTERN =
  /processo seletivo|seletivo|selec|substitut|temporari|contratacao|contrato|designac|visitante|bolsista|pss\b|chamamento|credenciamento/;
const PERMANENT_PATTERN = /concurso|professor (titular|doutor|adjunto|associado)/;

// "seleção" e "processo seletivo" vêm antes porque muita manchete de seleção também fala em "concurso"
export function classifyKind(title: string, position: string): OpeningKind {

  const text = normalize(`${title} ${position}`);

  if (TEMPORARY_PATTERN.test(text)) {
    return 'temporary';
  }

  if (PERMANENT_PATTERN.test(text)) {
    return 'permanent';
  }

  return 'unknown';
}

const HIGHER_PATTERN =
  /universidade|faculdade|centro universitario|magisterio superior|ensino superior|educacao superior|professor (titular|adjunto|associado|assistente|auxiliar|visitante)|docente|\b(usp|unesp|unicamp|uerj|ufmg|ufs|ufc|ufabc|unifesp|uemasul|unemat|uerr|unilab|ufopa|ufra|unifap|ufmt|ufes|unipampa)\b/;
const FEDERAL_INSTITUTE_PATTERN = /instituto federal|\bif[a-z]{0,8}\b|ebtt|cefet/;
const MUNICIPAL_PATTERN = /prefeitura|secretaria municipal|semed|smed|municipio|camara municipal/;
const BASIC_PATTERN =
  /educacao basica|educacao infantil|ensino fundamental|ensino medio|anos iniciais|anos finais|fundamental|pedagog|peb\b|creche|seduc|secretaria (de estado )?da educacao|escola/;

// prefeitura é sempre educação básica (mesmo com cargo "Professor Adjunto");
// institutos federais (EBTT) atendem os dois níveis, então ficam como não identificados
export function classifyLevel(title: string, organization: string, position: string): OpeningLevel {

  const text = normalize(`${title} ${organization} ${position}`);

  if (MUNICIPAL_PATTERN.test(text)) {
    return 'basic';
  }

  if (FEDERAL_INSTITUTE_PATTERN.test(text)) {
    return 'unknown';
  }

  if (HIGHER_PATTERN.test(text)) {
    return 'higher';
  }

  if (BASIC_PATTERN.test(text)) {
    return 'basic';
  }

  return 'unknown';
}

const STATEWIDE_PATTERN =
  /\bseduc\b|\bseec\b|\bsead\b|\bsee\b|secretaria (de estado|estadual)|secretaria d[ae] educacao do estado|governo do estado/;

// órgão estadual (Seduc, Secretaria de Estado): a vaga vale para o estado inteiro, então não tem uma cidade só
export function isStatewide(title: string, organization: string): boolean {

  const text = normalize(`${title} ${organization}`);

  return STATEWIDE_PATTERN.test(text) && !/universidade|faculdade|instituto federal/.test(text);
}
