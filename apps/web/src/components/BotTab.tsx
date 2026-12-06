import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type BotSettings, type BotStatus, type Municipality, type OpeningView, type TelegramChat } from '../api';
import { daysLeft, formatTime } from '../format';
import { FilterFields } from './FilterFields';
import { OpeningRow } from './OpeningRow';

interface BotTabProps {
  municipalities: Municipality[];
}

const PREVIEW_LIMIT = 40;

export function BotTab({ municipalities }: BotTabProps) {

  const [status, setStatus] = useState<BotStatus | null>(null);
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [saveState, setSaveState] = useState<string>('');
  const [chats, setChats] = useState<TelegramChat[]>([]);
  const [preview, setPreview] = useState<{ openings: OpeningView[]; newToday: number } | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [newTime, setNewTime] = useState('12:00');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openNow, setOpenNow] = useState<OpeningView[]>([]);
  // só salva depois que algo mudou na tela (não no carregamento)
  const dirty = useRef(false);

  const loadChats = useCallback(async () => setChats(await api.chats()), []);

  useEffect(() => {
    void (async () => {
      const [loadedStatus, loadedSettings] = await Promise.all([api.botStatus(), api.botSettings()]);
      setStatus(loadedStatus);
      setSettings(loadedSettings);
      await loadChats();
      // vagas abertas, só para o mapa mostrar onde tem vaga
      const all = await api.openings();
      setOpenNow(all.openings.filter((opening) => (daysLeft(opening.registrationEnd) ?? 0) >= 0));
    })().catch((error) => setLoadError(error instanceof Error ? error.message : String(error)));
  }, [loadChats]);

  // salva sozinho meio segundo depois da última mudança
  useEffect(() => {

    if (settings === null || !dirty.current) {
      return;
    }

    setSaveState('Salvando…');
    const timer = setTimeout(() => {
      api
        .saveBotSettings(settings)
        .then(() => setSaveState(`Salvo às ${formatTime(new Date())}`))
        .catch((error) => setSaveState(`Não salvou: ${error instanceof Error ? error.message : String(error)}`));
      dirty.current = false;
    }, 500);

    return () => clearTimeout(timer);
  }, [settings]);

  // a prévia acompanha os filtros da tela
  const filters = settings?.filters;
  useEffect(() => {

    if (!filters) {
      return;
    }

    const timer = setTimeout(() => {
      api.preview(filters).then(setPreview).catch(() => setPreview(null));
    }, 300);

    return () => clearTimeout(timer);
  }, [filters]);

  if (settings === null) {
    return <p className="empty">{loadError ? `Não foi possível carregar: ${loadError}` : 'Carregando…'}</p>;
  }

  const change = (changes: Partial<BotSettings>) => {
    dirty.current = true;
    setSettings({ ...settings, ...changes });
  };

  const sendTest = async () => {

    setTestResult('Enviando…');
    const result = await api.sendTest();
    setTestResult(
      result.sent > 0
        ? `Enviada para ${result.sent} ${result.sent === 1 ? 'chat' : 'chats'}.`
        : 'Ninguém recebeu: aprove um chat abaixo primeiro.',
    );
  };

  const approvedCount = chats.filter((chat) => chat.approved).length;

  return (
    <section className="bot-layout" aria-labelledby="bot-heading">
      <h2 id="bot-heading" className="visually-hidden">Bot do Telegram</h2>

      <div className={`bot-bar${settings.enabled && status?.running ? '' : ' is-off'}`}>
        <div className="bot-bar-state">
          {status?.running ? (
            <p>
              <strong>@{status.username}</strong>{' '}
              {settings.enabled ? `avisando ${approvedCount} ${approvedCount === 1 ? 'chat' : 'chats'}` : 'com os avisos pausados'}
            </p>
          ) : (
            <p>
              <strong>Bot desligado.</strong>{' '}
              {status?.configured
                ? 'Confira o TELEGRAM_BOT_TOKEN no .env e se não há outro processo usando o mesmo bot.'
                : 'Falta o TELEGRAM_BOT_TOKEN no .env.'}
            </p>
          )}
          <p className="save-state" role="status">{saveState}</p>
        </div>
        <label className="switch">
          <input type="checkbox" checked={settings.enabled} onChange={(event) => change({ enabled: event.target.checked })} />
          <span>{settings.enabled ? 'Avisos ligados' : 'Avisos pausados'}</span>
        </label>
        <button type="button" className="button button-quiet" onClick={() => void sendTest()}>
          Enviar mensagem de teste
        </button>
        {testResult && <p className="test-result">{testResult}</p>}
      </div>

      <div className="bot-columns">
        <div className="bot-filters">
          <h3>O que o bot avisa</h3>
          <p className="group-help">
            Os mesmos filtros que ela muda pelo Telegram com /states e /city. Tudo é salvo sozinho.
          </p>
          <FilterFields
            filters={settings.filters}
            onChange={(changes) => change({ filters: { ...settings.filters, ...changes } })}
            municipalities={municipalities}
            openings={openNow}
            showWords
          />
        </div>

        <div className="bot-preview">
          <h3>Prévia</h3>
          {preview === null ? (
            <p className="group-help">Calculando…</p>
          ) : (
            <>
              <p className="preview-count">
                <strong>{preview.openings.length}</strong> {preview.openings.length === 1 ? 'vaga aberta passa' : 'vagas abertas passam'} nesses
                filtros. {preview.newToday > 0 && `${preview.newToday} ${preview.newToday === 1 ? 'apareceu' : 'apareceram'} hoje.`}
              </p>
              <ol className="openings">
                {preview.openings.slice(0, PREVIEW_LIMIT).map((opening) => (
                  <OpeningRow key={opening.id} opening={opening} compact />
                ))}
              </ol>
              {preview.openings.length > PREVIEW_LIMIT && (
                <p className="group-help">Mais {preview.openings.length - PREVIEW_LIMIT} na aba Vagas.</p>
              )}
            </>
          )}
        </div>
      </div>

      <div className="bot-columns bot-settings">
        <div>
          <h3>Quem recebe</h3>
          {chats.length === 0 ? (
            <p className="group-help">Ninguém ainda. Mande /start para o bot no Telegram e recarregue esta página.</p>
          ) : (
            <ul className="chats">
              {chats.map((chat) => (
                <li key={chat.chatId}>
                  <span className="chat-name">
                    {chat.name}
                    <small>{chat.approved ? 'recebe os avisos' : 'pediu para receber'}</small>
                  </span>
                  <button
                    type="button"
                    className={chat.approved ? 'button button-quiet' : 'button'}
                    onClick={() => void api.setChatApproved(chat.chatId, !chat.approved).then(loadChats)}
                  >
                    {chat.approved ? 'Suspender' : 'Aprovar'}
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      if (confirm(`Remover ${chat.name}? Para voltar, basta mandar /start de novo.`)) {
                        void api.removeChat(chat.chatId).then(loadChats);
                      }
                    }}
                  >
                    remover
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3>Quando e como</h3>
          <fieldset className="group">
            <legend>Horários em que o sistema procura vagas novas</legend>
            <ul className="tags">
              {settings.collectTimes.map((time) => (
                <li key={time}>
                  {time}
                  <button
                    type="button"
                    aria-label={`Tirar ${time}`}
                    onClick={() => change({ collectTimes: settings.collectTimes.filter((item) => item !== time) })}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <div className="inline">
              <input type="time" value={newTime} onChange={(event) => setNewTime(event.target.value)} aria-label="Novo horário" />
              <button
                type="button"
                className="button button-quiet"
                onClick={() =>
                  !settings.collectTimes.includes(newTime) && change({ collectTimes: [...settings.collectTimes, newTime].sort() })
                }
              >
                Adicionar horário
              </button>
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>Lembrete de prazo</legend>
            <p className="group-help">Para as vagas que o bot já mandou, avisa de novo quando as inscrições estão acabando.</p>
            <select
              value={settings.reminderDays}
              onChange={(event) => change({ reminderDays: Number(event.target.value) })}
              aria-label="Lembrete de prazo"
            >
              <option value={0}>Não lembrar</option>
              <option value={1}>1 dia antes do fim</option>
              <option value={2}>2 dias antes do fim</option>
              <option value={3}>3 dias antes do fim</option>
              <option value={5}>5 dias antes do fim</option>
              <option value={7}>7 dias antes do fim</option>
            </select>
          </fieldset>

          <fieldset className="group">
            <legend>Formato dos avisos</legend>
            <label className="radio">
              <input type="radio" checked={settings.mode === 'each'} onChange={() => change({ mode: 'each' })} />
              Uma mensagem para cada vaga nova
            </label>
            <label className="radio">
              <input type="radio" checked={settings.mode === 'digest'} onChange={() => change({ mode: 'digest' })} />
              Uma mensagem só, com a lista das vagas novas
            </label>
          </fieldset>
        </div>
      </div>
    </section>
  );
}
