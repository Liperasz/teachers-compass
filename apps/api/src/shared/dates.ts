const TIME_ZONE = process.env.TZ || 'America/Sao_Paulo';

// dia de hoje no fuso de Brasília, no formato AAAA-MM-DD
export function todayIso(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: TIME_ZONE });
}

// colunas DATE voltam do banco como meia-noite UTC
export function dateToIso(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

export function isoToDate(iso: string | null): Date | null {
  return iso ? new Date(`${iso}T00:00:00Z`) : null;
}

// "2027-01-04" -> "04/01/2027"
export function formatIsoDate(iso: string | null): string {

  if (!iso) {
    return '';
  }

  const [year, month, day] = iso.split('-');

  return `${day}/${month}/${year}`;
}

export function isOpen(registrationEnd: string | null, today = todayIso()): boolean {
  return registrationEnd === null || registrationEnd >= today;
}
