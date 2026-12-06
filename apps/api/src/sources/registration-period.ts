export interface RegistrationPeriod {
  // datas no formato AAAA-MM-DD (sem fuso, só o dia)
  start: string | null;
  end: string | null;
}

// lê textos como "07 a 11/12/2026", "05/12 a 10/01/2027" ou "Prorrogado até 15/12/2026"
export function parseRegistrationPeriod(text: string): RegistrationPeriod {

  const tokens = [...text.matchAll(/(\d{1,2})(?:\/(\d{1,2})(?:\/(\d{4}))?)?/g)]
    .map((match) => ({
      day: Number(match[1]),
      month: match[2] ? Number(match[2]) : null,
      year: match[3] ? Number(match[3]) : null,
    }))
    .filter((token) => token.day >= 1 && token.day <= 31);

  // o fim é sempre a última data completa; sem ela não dá para saber o prazo
  const endIndex = tokens.findLastIndex((token) => token.month !== null && token.year !== null);
  if (endIndex === -1) {
    return { start: null, end: null };
  }

  const end = tokens[endIndex];
  const startToken = endIndex > 0 ? tokens[endIndex - 1] : null;
  if (startToken === null) {
    return { start: null, end: toIso(end.year!, end.month!, end.day) };
  }

  // completa o início com o mês/ano do fim (e volta um ano quando passa da virada, ex.: 20/12 a 10/01/2027)
  const startMonth = startToken.month ?? end.month!;
  let startYear = startToken.year ?? end.year!;
  if (startToken.year === null && startMonth > end.month!) {
    startYear -= 1;
  }

  return {
    start: toIso(startYear, startMonth, startToken.day),
    end: toIso(end.year!, end.month!, end.day),
  };
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
