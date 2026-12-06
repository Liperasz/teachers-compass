import { useEffect, useState } from 'react';

// estado que sobrevive a recarregar a página (filtros da aba Vagas)
export function useStoredState<T extends object>(key: string, initial: T) {

  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? { ...initial, ...JSON.parse(stored) } : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}

// a última visita vale pela sessão inteira, senão a marca de "novo" sumiria no primeiro recarregamento
export function previousVisit(): string | null {

  const sessionValue = sessionStorage.getItem('previousVisit');
  if (sessionValue !== null) {
    return sessionValue || null;
  }

  const last = localStorage.getItem('lastVisit');
  sessionStorage.setItem('previousVisit', last ?? '');
  localStorage.setItem('lastVisit', new Date().toISOString());

  return last;
}
