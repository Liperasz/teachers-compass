import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, type Municipality, type OpeningsResponse } from '../api';
import { DEFAULT_FILTERS, matchesFilters, type BotFilters } from '../../../api/src/shared/filters';
import { matchesSearch } from '../../../api/src/shared/search';
import { daysLeft, deadlineBand, formatDateTime } from '../format';
import { previousVisit, useStoredState } from '../storage';
import { SUBJECT_LABELS } from '../../../api/src/shared/subjects';
import { FilterFields } from './FilterFields';
import { OpeningRow } from './OpeningRow';

interface SiteFilters extends BotFilters {
  text: string;
  // "open" = abertas, "week" = encerra em até 7 dias, "all" = inclui encerradas
  deadline: 'open' | 'week' | 'all';
  sort: 'deadline' | 'salary' | 'recent';
}

const INITIAL: SiteFilters = { ...DEFAULT_FILTERS, text: '', deadline: 'open', sort: 'deadline' };

const KIND_SHORT = { permanent: 'Efetivo', temporary: 'Temporário' };
const LEVEL_SHORT = { basic: 'Educação básica', higher: 'Ensino superior' };

interface OpeningsTabProps {
  municipalities: Municipality[];
}

export function OpeningsTab({ municipalities }: OpeningsTabProps) {

  const [data, setData] = useState<OpeningsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [filters, setFilters] = useStoredState<SiteFilters>('openingsFilters', INITIAL);
  const [panelOpen, setPanelOpen] = useState(false);
  const [lastVisit] = useState(previousVisit);

  const load = useCallback(async (refresh: boolean) => {

    setLoading(true);
    try {
      setData(await api.openings(refresh));
      setFailure(null);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const update = (changes: Partial<SiteFilters>) => setFilters((current) => ({ ...current, ...changes }));

  const visible = useMemo(() => {

    if (data === null) {
      return [];
    }

    const list = data.openings.filter((opening) => {

      const days = daysLeft(opening.registrationEnd);
      if (filters.deadline !== 'all' && days !== null && days < 0) {
        return false;
      }
      if (filters.deadline === 'week' && (days === null || days > 7)) {
        return false;
      }

      return matchesSearch(opening, filters.text) && matchesFilters(opening, filters);
    });

    // cópia antes de ordenar para não mexer no estado
    return [...list].sort((a, b) => {
      if (filters.sort === 'salary') {
        return (b.maxSalary ?? -1) - (a.maxSalary ?? -1);
      }
      if (filters.sort === 'recent') {
        return b.firstSeenAt.localeCompare(a.firstSeenAt);
      }
      return (a.registrationEnd ?? '9999').localeCompare(b.registrationEnd ?? '9999');
    });
  }, [data, filters]);

  // vagas com inscrição aberta, para o mapa
  const openNow = useMemo(
    () => (data?.openings ?? []).filter((opening) => (daysLeft(opening.registrationEnd) ?? 0) >= 0),
    [data],
  );

  // etiquetas dos filtros ativos, cada uma com o jeito de desfazer
  const active: { label: string; clear: () => void }[] = [
    ...filters.cities.map((city) => ({
      label: city.replace('/', ' '),
      clear: () => update({ cities: filters.cities.filter((item) => item !== city) }),
    })),
    ...filters.states.map((state) => ({
      label: state,
      clear: () => update({ states: filters.states.filter((item) => item !== state) }),
    })),
    ...filters.kinds.map((kind) => ({ label: KIND_SHORT[kind], clear: () => update({ kinds: filters.kinds.filter((item) => item !== kind) }) })),
    ...filters.levels.map((level) => ({
      label: LEVEL_SHORT[level],
      clear: () => update({ levels: filters.levels.filter((item) => item !== level) }),
    })),
    ...filters.subjects.map((subject) => ({
      label: SUBJECT_LABELS[subject],
      clear: () => update({ subjects: filters.subjects.filter((item) => item !== subject) }),
    })),
    ...(filters.minSalary !== null ? [{ label: `Salário a partir de R$ ${filters.minSalary}`, clear: () => update({ minSalary: null }) }] : []),
  ];

  const filterCount = active.length;

  return (
    <section className="openings-layout" aria-labelledby="openings-heading">
      <h2 id="openings-heading" className="visually-hidden">Vagas</h2>

      {panelOpen && <button type="button" className="panel-backdrop" aria-label="Fechar filtros" onClick={() => setPanelOpen(false)} />}

      <aside className={`filter-panel${panelOpen ? ' is-open' : ''}`} aria-label="Filtros">
        <div className="filter-panel-head">
          <h3>Filtros</h3>
          <button type="button" className="panel-close" onClick={() => setPanelOpen(false)}>
            Ver {visible.length} {visible.length === 1 ? 'vaga' : 'vagas'}
          </button>
        </div>

        <FilterFields filters={filters} onChange={update} municipalities={municipalities} openings={openNow} />

        <fieldset className="group">
          <legend>Prazo</legend>
          <div className="options">
            {[
              { value: 'open' as const, label: 'Inscrições abertas' },
              { value: 'week' as const, label: 'Encerra em 7 dias' },
              { value: 'all' as const, label: 'Todas' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                className="toggle"
                aria-pressed={filters.deadline === option.value}
                onClick={() => update({ deadline: option.value })}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        {filterCount > 0 && (
          <button type="button" className="text-button" onClick={() => setFilters({ ...INITIAL, text: filters.text, sort: filters.sort })}>
            Limpar todos os filtros
          </button>
        )}
      </aside>

      <div className="results">
        <div className="toolbar">
          <input
            type="search"
            className="search"
            value={filters.text}
            placeholder="Buscar: matemática, pedagogia, nome do órgão…"
            aria-label="Buscar nas vagas"
            onChange={(event) => update({ text: event.target.value })}
          />
          <button type="button" className="button button-quiet filters-button" onClick={() => setPanelOpen(true)}>
            Filtros{filterCount > 0 ? ` (${filterCount})` : ''}
          </button>
          <label className="sort">
            <span className="visually-hidden">Ordenar por</span>
            <select value={filters.sort} onChange={(event) => update({ sort: event.target.value as SiteFilters['sort'] })}>
              <option value="deadline">Prazo mais próximo</option>
              <option value="salary">Maior salário</option>
              <option value="recent">Mais recentes</option>
            </select>
          </label>
        </div>

        <div className="summary">
          <p className="count">
            <strong>{visible.length}</strong> {visible.length === 1 ? 'vaga' : 'vagas'}
            {data && visible.length !== data.openings.length && <span> de {data.openings.length}</span>}
          </p>
          {active.length > 0 && (
            <ul className="active-filters" aria-label="Filtros ativos">
              {active.map((item) => (
                <li key={item.label}>
                  {item.label}
                  <button type="button" aria-label={`Tirar filtro ${item.label}`} onClick={item.clear}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="collected">
            {data?.lastSuccessAt ? `Atualizado em ${formatDateTime(data.lastSuccessAt)}` : 'Ainda não houve coleta'}
            <button type="button" className="text-button" onClick={() => void load(true)} disabled={loading}>
              {loading ? 'atualizando…' : 'atualizar agora'}
            </button>
          </p>
        </div>

        {failure && <p className="alert">Não foi possível carregar as vagas: {failure}</p>}
        {data?.lastError && (
          <p className="alert">A última coleta falhou ({data.lastError}). A lista mostra o que foi coletado antes.</p>
        )}

        {data && visible.length === 0 && !loading && (
          <div className="empty">
            <p>Nenhuma vaga com esses filtros.</p>
            <p>Tire uma cidade, marque a UF inteira ou mude o prazo para "Todas".</p>
          </div>
        )}

        <OpeningList openings={visible} grouped={filters.sort === 'deadline'} lastVisit={lastVisit} />
      </div>
    </section>
  );
}

interface OpeningListProps {
  openings: OpeningsResponse['openings'];
  grouped: boolean;
  lastVisit: string | null;
}

// ordenada por prazo, a lista ganha faixas ("Encerra nos próximos 7 dias"...)
function OpeningList({ openings, grouped, lastVisit }: OpeningListProps) {

  const isNew = (firstSeenAt: string) => lastVisit !== null && firstSeenAt > lastVisit;

  if (!grouped) {
    return (
      <ol className="openings">
        {openings.map((opening) => (
          <OpeningRow key={opening.id} opening={opening} isNew={isNew(opening.firstSeenAt)} />
        ))}
      </ol>
    );
  }

  const bands: { name: string; items: typeof openings }[] = [];
  for (const opening of openings) {
    const name = deadlineBand(daysLeft(opening.registrationEnd));
    if (bands.length === 0 || bands[bands.length - 1].name !== name) {
      bands.push({ name, items: [] });
    }
    bands[bands.length - 1].items.push(opening);
  }

  return (
    <>
      {bands.map((band) => (
        <section key={band.name} className="band" aria-label={band.name}>
          <h3 className="band-name">
            {band.name} <span>{band.items.length}</span>
          </h3>
          <ol className="openings">
            {band.items.map((opening) => (
              <OpeningRow key={opening.id} opening={opening} isNew={isNew(opening.firstSeenAt)} />
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}
