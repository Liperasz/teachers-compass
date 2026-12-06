import { useId, useMemo, useState } from 'react';
import type { Municipality } from '../api';
import { normalize } from '../../../api/src/shared/text';

interface CityPickerProps {
  municipalities: Municipality[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

const MAX_SUGGESTIONS = 8;

// busca de cidade com sugestões (lista do IBGE); as escolhidas ficam como etiquetas "Nome/UF"
export function CityPicker({ municipalities, selected, onChange }: CityPickerProps) {

  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const suggestions = useMemo(() => {

    const term = normalize(query);
    if (term.length < 2) {
      return [];
    }

    // primeiro as que começam com o texto, depois as que só contêm
    const starts = municipalities.filter((municipality) => normalize(municipality.name).startsWith(term));
    const contains = municipalities.filter(
      (municipality) => !normalize(municipality.name).startsWith(term) && normalize(municipality.name).includes(term),
    );

    return [...starts, ...contains]
      .map((municipality) => `${municipality.name}/${municipality.state}`)
      .filter((city) => !selected.includes(city))
      .slice(0, MAX_SUGGESTIONS);
  }, [query, municipalities, selected]);

  const pick = (city: string) => {
    onChange([...selected, city]);
    setQuery('');
    setActive(0);
  };

  const open = suggestions.length > 0;

  return (
    <div className="city-picker">
      <div className="combo">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          aria-label="Adicionar cidade"
          autoComplete="off"
          value={query}
          placeholder="Digite o nome da cidade"
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' && open) {
              event.preventDefault();
              setActive((active + 1) % suggestions.length);
            } else if (event.key === 'ArrowUp' && open) {
              event.preventDefault();
              setActive((active - 1 + suggestions.length) % suggestions.length);
            } else if (event.key === 'Enter' && open) {
              event.preventDefault();
              pick(suggestions[active]);
            } else if (event.key === 'Escape') {
              setQuery('');
            }
          }}
        />
        {open && (
          <ul className="combo-list" id={listId} role="listbox">
            {suggestions.map((city, index) => {
              const [name, state] = city.split('/');
              return (
                <li
                  key={city}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === active}
                  // mousedown para escolher antes do input perder o foco
                  onMouseDown={(event) => {
                    event.preventDefault();
                    pick(city);
                  }}
                  onMouseEnter={() => setActive(index)}
                >
                  {name} <span>{state}</span>
                </li>
              );
            })}
          </ul>
        )}
        {query.trim().length >= 2 && !open && <p className="combo-empty">Nenhuma cidade com esse nome.</p>}
      </div>

      {selected.length > 0 && (
        <ul className="tags">
          {selected.map((city) => {
            const [name, state] = city.split('/');
            return (
              <li key={city}>
                {name} <span>{state}</span>
                <button
                  type="button"
                  aria-label={`Tirar ${name}`}
                  onClick={() => onChange(selected.filter((item) => item !== city))}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
