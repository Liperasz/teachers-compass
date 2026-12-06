import type { BotFilters } from '../../api/src/shared/filters';
import type { OpeningView } from '../../api/src/shared/opening';

export type { BotFilters, OpeningView };

export interface OpeningsResponse {
  openings: OpeningView[];
  lastRunAt: string | null;
  lastError: string | null;
  lastSuccessAt: string | null;
}

export interface Municipality {
  name: string;
  state: string;
}

export interface BotSettings {
  filters: BotFilters;
  enabled: boolean;
  collectTimes: string[];
  mode: 'each' | 'digest';
  reminderDays: number;
}

export interface BotStatus {
  configured: boolean;
  running: boolean;
  username: string | null;
}

export interface TelegramChat {
  chatId: string;
  name: string;
  approved: boolean;
  createdAt: string;
}

export interface NotificationEntry {
  id: number;
  type: 'new' | 'update' | 'reminder';
  sentAt: string;
  chatName: string;
  organization: string;
  position: string;
  state: string;
  cities: string[];
  url: string;
}

export interface CollectionRun {
  id: number;
  source: string;
  trigger: string;
  startedAt: string;
  finishedAt: string | null;
  found: number;
  newCount: number;
  error: string | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {

  const response = await fetch(path, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `Erro ${response.status} ao falar com o servidor.`);
  }

  return response.json() as Promise<T>;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const api = {
  openings: (refresh = false) => request<OpeningsResponse>(`/api/openings${refresh ? '?refresh=1' : ''}`),
  municipalities: () => request<{ states: string[]; municipalities: Municipality[] }>('/api/municipalities'),
  botStatus: () => request<BotStatus>('/api/bot/status'),
  botSettings: () => request<BotSettings>('/api/bot/settings'),
  saveBotSettings: (settings: Partial<BotSettings>) => request<BotSettings>('/api/bot/settings', json('PUT', settings)),
  preview: (filters: BotFilters) =>
    request<{ openings: OpeningView[]; newToday: number }>('/api/bot/preview', json('POST', { filters })),
  chats: () => request<TelegramChat[]>('/api/bot/chats'),
  setChatApproved: (chatId: string, approved: boolean) =>
    request<TelegramChat>(`/api/bot/chats/${chatId}`, json('PATCH', { approved })),
  removeChat: (chatId: string) => request<{ ok: boolean }>(`/api/bot/chats/${chatId}`, { method: 'DELETE' }),
  sendTest: () => request<{ sent: number }>('/api/bot/test', { method: 'POST' }),
  notifications: () => request<NotificationEntry[]>('/api/history/notifications'),
  runs: () => request<CollectionRun[]>('/api/history/runs'),
};
