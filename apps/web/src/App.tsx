import { useEffect, useState } from 'react';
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

  return (
    <div className="page">
      <header className="masthead">
        <h1>
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M16 5 L20 16 L16 27 L12 16 Z" fill="currentColor" />
            <path d="M16 5 L20 16 L12 16 Z" fill="var(--red)" />
          </svg>
          teachers-compass
        </h1>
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
