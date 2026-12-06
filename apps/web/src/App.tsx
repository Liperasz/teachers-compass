import { useEffect, useState } from 'react';
import { Logo } from './components/Logo';
import { useTheme } from './theme';
import { api, type Municipality } from './api';
import { BotTab } from './components/BotTab';
import { HistoryTab } from './components/HistoryTab';
import { OpeningsTab } from './components/OpeningsTab';

const TABS = [
  { id: 'openings', label: 'Vagas' },
  { id: 'bot', label: 'Bot do Telegram' },
  { id: 'history', label: 'Histórico' },
] as const;

type TabId = (typeof TABS)[number]['id'];

// a aba fica no endereço (#bot, #history) para o recarregar não voltar para Vagas
function tabFromHash(): TabId {
  const hash = window.location.hash.slice(1);
  return TABS.some((tab) => tab.id === hash) ? (hash as TabId) : 'openings';
}

export function App() {

  const [tab, setTab] = useState<TabId>(tabFromHash);
  const [municipalities, setMunicipalities] = useState<Municipality[]>([]);

  useEffect(() => {
    void api.municipalities().then((places) => setMunicipalities(places.municipalities));
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const [theme, toggleTheme] = useTheme();

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead-brand">
          <h1>
            <Logo />
            teachers-compass
          </h1>
          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Mudar para o modo claro' : 'Mudar para o modo escuro'}
          >
            {theme === 'dark' ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
              </svg>
            )}
            {theme === 'dark' ? 'Claro' : 'Escuro'}
          </button>
        </div>
        <nav className="tabs" aria-label="Seções">
          {TABS.map((item) => (
            <a key={item.id} href={`#${item.id}`} aria-current={tab === item.id ? 'page' : undefined}>
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <main>
        {tab === 'openings' && <OpeningsTab municipalities={municipalities} />}
        {tab === 'bot' && <BotTab municipalities={municipalities} />}
        {tab === 'history' && <HistoryTab />}
      </main>
    </div>
  );
}
