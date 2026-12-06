import { lazy, Suspense, useState } from 'react';
import type { BotFilters, Municipality, OpeningView } from '../api';
import { REGIONS } from '../regions';
import { CityPicker } from './CityPicker';

// o mapa (d3 + contornos) só é baixado quando alguém abre
const MapPicker = lazy(() => import('./MapPicker').then((module) => ({ default: module.MapPicker })));

interface FilterFieldsProps {
  filters: BotFilters;
  onChange: (changes: Partial<BotFilters>) => void;
  municipalities: Municipality[];
  // vagas abertas, para o mapa mostrar onde tem vaga
  openings: OpeningView[];
  // palavras obrigatórias/proibidas só aparecem na aba do bot
  showWords?: boolean;
}

const KIND_OPTIONS = [
  { value: 'permanent' as const, label: 'Efetivo (concurso)' },
  { value: 'temporary' as const, label: 'Temporário (seleção)' },
];

const LEVEL_OPTIONS = [
  { value: 'basic' as const, label: 'Educação básica' },
  { value: 'higher' as const, label: 'Ensino superior' },
];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

// campos de filtro usados pela aba Vagas e pela aba do bot
export function FilterFields({ filters, onChange, municipalities, openings, showWords = false }: FilterFieldsProps) {

  const [mapOpen, setMapOpen] = useState(false);

  return (
    <>
      {mapOpen && (
        <Suspense fallback={null}>
          <MapPicker
            states={filters.states}
            cities={filters.cities}
            openings={openings}
            onChange={onChange}
            onClose={() => setMapOpen(false)}
          />
        </Suspense>
      )}

      <fieldset className="group">
        <legend>Onde</legend>
        <p className="group-help">Cidades e UFs somam: a vaga aparece se for de uma das cidades ou de uma UF marcada.</p>
        <CityPicker municipalities={municipalities} selected={filters.cities} onChange={(cities) => onChange({ cities })} />
        <button type="button" className="button button-quiet map-button" onClick={() => setMapOpen(true)}>
          Escolher no mapa
        </button>

        <div className="regions">
          {REGIONS.map((region) => (
            <div key={region.name} className="region">
              <span className="region-name">{region.name}</span>
              <div className="region-states">
                {region.states.map((state) => (
                  <button
                    key={state}
                    type="button"
                    className="toggle toggle-state"
                    aria-pressed={filters.states.includes(state)}
                    onClick={() => onChange({ states: toggle(filters.states, state) })}
                  >
                    {state}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className="group">
        <legend>Tipo de vaga</legend>
        <div className="options">
          {KIND_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="toggle"
              aria-pressed={filters.kinds.includes(option.value)}
              onClick={() => onChange({ kinds: toggle(filters.kinds, option.value) })}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="options">
          {LEVEL_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className="toggle"
              aria-pressed={filters.levels.includes(option.value)}
              onClick={() => onChange({ levels: toggle(filters.levels, option.value) })}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="group-help">Nada marcado mostra tudo. Vagas que o sistema não conseguiu classificar sempre aparecem.</p>
      </fieldset>

      <fieldset className="group">
        <legend>Salário</legend>
        <label className="money-input">
          <span>a partir de R$</span>
          <input
            type="number"
            min={0}
            step={100}
            inputMode="numeric"
            value={filters.minSalary ?? ''}
            placeholder="qualquer"
            onChange={(event) => onChange({ minSalary: event.target.value ? Number(event.target.value) : null })}
          />
        </label>
      </fieldset>

      {showWords && (
        <fieldset className="group">
          <legend>Palavras</legend>
          <label className="stacked">
            <span>Avisar só se tiver alguma destas (separe por vírgula)</span>
            <input
              type="text"
              defaultValue={filters.includeWords.join(', ')}
              placeholder="ex.: matemática, pedagogia"
              onBlur={(event) => onChange({ includeWords: splitWords(event.target.value) })}
            />
          </label>
          <label className="stacked">
            <span>Nunca avisar se tiver alguma destas</span>
            <input
              type="text"
              defaultValue={filters.excludeWords.join(', ')}
              placeholder="ex.: titular, medicina"
              onBlur={(event) => onChange({ excludeWords: splitWords(event.target.value) })}
            />
          </label>
        </fieldset>
      )}
    </>
  );
}

function splitWords(value: string): string[] {
  return value.split(',').map((word) => word.trim()).filter(Boolean);
}
