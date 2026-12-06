import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

// o index.html já aplica o tema antes de desenhar a página (sem piscar branco); aqui só lê e troca
export function useTheme() {

  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  return [theme, () => setTheme(theme === 'dark' ? 'light' : 'dark')] as const;
}
