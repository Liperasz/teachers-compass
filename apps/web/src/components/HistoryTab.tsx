import { useEffect, useState } from 'react';
import { api, type CollectionRun, type NotificationEntry } from '../api';
import { formatDateTime } from '../format';

const NOTIFICATION_LABELS = { new: 'Vaga nova', update: 'Prorrogação', reminder: 'Lembrete de prazo' };
const TRIGGER_LABELS: Record<string, string> = { schedule: 'agendada', site: 'site', manual: 'manual' };

export function HistoryTab() {

  const [notifications, setNotifications] = useState<NotificationEntry[] | null>(null);
  const [runs, setRuns] = useState<CollectionRun[] | null>(null);

  useEffect(() => {
    void api.notifications().then(setNotifications);
    void api.runs().then(setRuns);
  }, []);

  return (
    <section className="tab-history" aria-labelledby="history-heading">
      <h2 id="history-heading" className="visually-hidden">Histórico</h2>

      <h3>Avisos enviados</h3>
      {notifications?.length === 0 && <p className="empty">O bot ainda não mandou nenhum aviso.</p>}
      {notifications && notifications.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Quando</th>
                <th>Aviso</th>
                <th>Vaga</th>
                <th>Local</th>
                <th>Chat</th>
              </tr>
            </thead>
            <tbody>
              {notifications.map((notification) => (
                <tr key={notification.id}>
                  <td>{formatDateTime(notification.sentAt)}</td>
                  <td>{NOTIFICATION_LABELS[notification.type]}</td>
                  <td>
                    <a href={notification.url} target="_blank" rel="noreferrer">
                      {notification.organization}
                    </a>
                  </td>
                  <td>{[...notification.cities, notification.state].join(', ')}</td>
                  <td>{notification.chatName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3>Coletas</h3>
      {runs?.length === 0 && <p className="empty">Nenhuma coleta ainda.</p>}
      {runs && runs.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Início</th>
                <th>Origem</th>
                <th className="number">Encontradas</th>
                <th className="number">Novas</th>
                <th>Resultado</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id} className={run.error ? 'is-error' : undefined}>
                  <td>{formatDateTime(run.startedAt)}</td>
                  <td>{TRIGGER_LABELS[run.trigger] ?? run.trigger}</td>
                  <td className="number">{run.found}</td>
                  <td className="number">{run.newCount}</td>
                  <td>{run.error ?? (run.finishedAt ? 'ok' : 'em andamento')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
