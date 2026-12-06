import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type ZoomBehavior } from 'd3-zoom';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { OpeningView } from '../api';

interface PlaceProperties {
  code: string;
  state: string;
  name: string;
}

type PlaceCollection = FeatureCollection<Geometry, PlaceProperties>;
type PlaceFeature = Feature<Geometry, PlaceProperties>;

interface MapPickerProps {
  states: string[];
  cities: string[];
  openings: OpeningView[];
  onChange: (changes: { states?: string[]; cities?: string[] }) => void;
  onClose: () => void;
}

const WIDTH = 800;
const HEIGHT = 640;

// os contornos ficam em public/maps (gerados por scripts/fetch-maps.mjs); cada UF só é baixada quando aberta
const cache = new Map<string, Promise<PlaceCollection>>();

function loadMap(name: string): Promise<PlaceCollection> {

  let promise = cache.get(name);
  if (promise === undefined) {
    promise = fetch(`/maps/${name}.json`).then((response) => {
      if (!response.ok) {
        throw new Error(`mapa ${name} não encontrado`);
      }
      return response.json() as Promise<PlaceCollection>;
    });
    cache.set(name, promise);
  }

  return promise;
}

// tom de azul pela quantidade de vagas abertas (o marcado fica com a cor da caneta)
function tint(count: number): string {

  if (count >= 10) {
    return 'var(--map-3)';
  }
  if (count >= 3) {
    return 'var(--map-2)';
  }
  if (count >= 1) {
    return 'var(--map-1)';
  }

  return 'var(--map-0)';
}

function plural(count: number): string {
  return count === 1 ? '1 vaga aberta' : `${count} vagas abertas`;
}

export function MapPicker({ states, cities, openings, onChange, onClose }: MapPickerProps) {

  const [brazil, setBrazil] = useState<PlaceCollection | null>(null);
  const [openState, setOpenState] = useState<string | null>(null);
  const [stateMap, setStateMap] = useState<PlaceCollection | null>(null);
  const [focus, setFocus] = useState<PlaceProperties | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // última ação no mapa, escrita no painel (no celular não tem "passar o mouse")
  const [lastAction, setLastAction] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const layerRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    loadMap('brazil').then(setBrazil).catch((error) => setFailure(String(error)));
  }, []);

  useEffect(() => {

    if (openState === null) {
      setStateMap(null);
      return;
    }

    setStateMap(null);
    setLastAction(null);
    loadMap(openState).then(setStateMap).catch((error) => setFailure(String(error)));
  }, [openState]);

  // Esc fecha o mapa (ou volta para o Brasil)
  useEffect(() => {

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (openState) {
          setOpenState(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [openState, onClose]);

  // zoom e arraste com mouse ou dedos; volta ao normal a cada troca de mapa
  useEffect(() => {

    const svg = svgRef.current;
    if (svg === null) {
      return;
    }

    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 24])
      .translateExtent([
        [0, 0],
        [WIDTH, HEIGHT],
      ])
      .filter((event: Event) => event.type !== 'dblclick')
      .on('zoom', (event) => {
        layerRef.current?.setAttribute('transform', event.transform.toString());
        setScale(event.transform.k);
      });

    zoomRef.current = behavior;
    select(svg).call(behavior).call(behavior.transform, zoomIdentity);

    return () => {
      select(svg).on('.zoom', null);
    };
  }, [openState]);

  // contagem de vagas abertas por UF e por cidade
  const counts = useMemo(() => {

    const byState = new Map<string, number>();
    const byCity = new Map<string, number>();
    for (const opening of openings) {
      byState.set(opening.state, (byState.get(opening.state) ?? 0) + 1);
      for (const city of opening.cities) {
        const key = `${city}/${opening.state}`;
        byCity.set(key, (byCity.get(key) ?? 0) + 1);
      }
    }

    return { byState, byCity };
  }, [openings]);

  const collection = openState ? stateMap : brazil;
  const path = useMemo(() => {

    if (collection === null) {
      return null;
    }

    const projection = geoMercator().fitExtent(
      [
        [16, 16],
        [WIDTH - 16, HEIGHT - 16],
      ],
      collection,
    );

    return geoPath(projection);
  }, [collection]);

  const statesWithCities = new Set(cities.map((city) => city.split('/')[1]));

  const toggleState = (state: string) =>
    onChange({ states: states.includes(state) ? states.filter((item) => item !== state) : [...states, state] });

  const toggleCity = (city: string) => {

    const removing = cities.includes(city);
    onChange({ cities: removing ? cities.filter((item) => item !== city) : [...cities, city] });

    const name = city.split('/')[0];
    setLastAction(`${name} ${removing ? 'desmarcada' : 'marcada'} (${plural(counts.byCity.get(city) ?? 0)})`);
  };

  const zoomBy = (factor: number) => {
    if (svgRef.current && zoomRef.current) {
      select(svgRef.current).call(zoomRef.current.scaleBy, factor);
    }
  };

  const describe = (place: PlaceProperties): string => {

    if (openState) {
      return `${place.name}: ${plural(counts.byCity.get(`${place.name}/${place.state}`) ?? 0)}`;
    }

    return `${place.name} (${place.state}): ${plural(counts.byState.get(place.state) ?? 0)}`;
  };

  const showTooltip = (event: PointerEvent, place: PlaceProperties) => {

    const box = svgRef.current?.getBoundingClientRect();
    if (box) {
      setTooltip({ x: event.clientX - box.left, y: event.clientY - box.top, text: describe(place) });
    }
  };

  const renderFeature = (feature: PlaceFeature) => {

    const place = feature.properties;
    const d = path?.(feature) ?? '';

    if (openState) {
      const city = `${place.name}/${place.state}`;
      const selected = cities.includes(city);
      return (
        <path
          key={place.code}
          d={d}
          className={`map-area${selected ? ' is-selected' : ''}`}
          fill={selected ? 'var(--ink)' : tint(counts.byCity.get(city) ?? 0)}
          strokeWidth={0.6 / scale}
          onClick={() => toggleCity(city)}
          onPointerMove={(event) => showTooltip(event, place)}
          onPointerLeave={() => setTooltip(null)}
        />
      );
    }

    const selected = states.includes(place.state);
    return (
      <path
        key={place.code}
        d={d}
        className={`map-area${selected ? ' is-selected' : ''}${statesWithCities.has(place.state) ? ' has-cities' : ''}`}
        fill={selected ? 'var(--ink)' : tint(counts.byState.get(place.state) ?? 0)}
        strokeWidth={(statesWithCities.has(place.state) ? 2.5 : 1) / scale}
        onClick={() => {
          toggleState(place.state);
          setFocus(place);
        }}
        onDoubleClick={() => setOpenState(place.state)}
        onPointerMove={(event) => showTooltip(event, place)}
        onPointerLeave={() => setTooltip(null)}
      />
    );
  };

  const focusState = openState ?? focus?.state ?? null;
  const focusName = brazil?.features.find((feature) => feature.properties.state === focusState)?.properties.name;
  const chosenHere = openState ? cities.filter((city) => city.endsWith(`/${openState}`)) : [];

  return (
    <div className="map-overlay" role="dialog" aria-modal="true" aria-labelledby="map-title">
      <div className="map-dialog">
        <header className="map-header">
          <h3 id="map-title">
            {openState ? (
              <>
                <button type="button" className="text-button" onClick={() => setOpenState(null)}>
                  Brasil
                </button>
                <span aria-hidden="true"> › </span>
                {focusName ?? openState}
              </>
            ) : (
              'Escolher no mapa'
            )}
          </h3>
          <button type="button" className="button" onClick={onClose}>
            Pronto
          </button>
        </header>

        <div className="map-body">
          <div className="map-canvas">
            {failure && <p className="alert">Não foi possível carregar o mapa: {failure}</p>}
            {collection === null && !failure && <p className="map-loading">Carregando o mapa…</p>}
            <svg ref={svgRef} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={openState ? `Municípios de ${focusName}` : 'Mapa do Brasil por UF'}>
              <g ref={layerRef}>
                {collection?.features.map(renderFeature)}
                {!openState &&
                  path &&
                  brazil?.features.map((feature) => {
                    const [x, y] = path.centroid(feature);
                    const selected = states.includes(feature.properties.state);
                    return (
                      <text
                        key={`label-${feature.properties.code}`}
                        x={x}
                        y={y}
                        className={`map-label${selected ? ' is-selected' : ''}`}
                        fontSize={15 / scale}
                        strokeWidth={3 / scale}
                      >
                        {feature.properties.state}
                      </text>
                    );
                  })}
              </g>
            </svg>
            {tooltip && (
              <div className="map-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
                {tooltip.text}
              </div>
            )}
            <div className="map-zoom">
              <button type="button" aria-label="Aproximar" onClick={() => zoomBy(1.6)}>
                +
              </button>
              <button type="button" aria-label="Afastar" onClick={() => zoomBy(1 / 1.6)}>
                −
              </button>
            </div>
          </div>

          <aside className="map-side">
            {openState ? (
              <>
                <p>Clique nos municípios para marcar ou desmarcar. Role ou use + e − para aproximar, e arraste para mover.</p>
                {lastAction && (
                  <p className="map-focus" role="status">
                    <strong>{lastAction}</strong>
                  </p>
                )}
                <button type="button" className={states.includes(openState) ? 'button' : 'button button-quiet'} onClick={() => toggleState(openState)}>
                  {states.includes(openState) ? `${openState} inteiro marcado` : `Marcar ${openState} inteiro`}
                </button>
                <h4>Marcadas em {openState}</h4>
                {chosenHere.length === 0 ? (
                  <p className="group-help">Nenhuma ainda.</p>
                ) : (
                  <ul className="tags">
                    {chosenHere.map((city) => (
                      <li key={city}>
                        {city.split('/')[0]}
                        <button type="button" aria-label={`Tirar ${city}`} onClick={() => toggleCity(city)}>
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p>Clique num estado para marcar a UF inteira. Para escolher cidades, dê dois cliques no estado ou use o botão abaixo.</p>
                {focus ? (
                  <>
                    <p className="map-focus">
                      <strong>{focus.name}</strong>
                      <span>{plural(counts.byState.get(focus.state) ?? 0)}</span>
                    </p>
                    <button type="button" className="button" onClick={() => setOpenState(focus.state)}>
                      Ver municípios de {focus.state}
                    </button>
                  </>
                ) : (
                  <p className="group-help">Toque num estado para ver as opções.</p>
                )}
              </>
            )}

            <ul className="map-legend" aria-label="Legenda">
              <li>
                <i style={{ background: 'var(--ink)' }} /> marcado
              </li>
              <li>
                <i style={{ background: 'var(--map-3)' }} /> 10 ou mais vagas abertas
              </li>
              <li>
                <i style={{ background: 'var(--map-2)' }} /> 3 a 9
              </li>
              <li>
                <i style={{ background: 'var(--map-1)' }} /> 1 ou 2
              </li>
              {!openState && (
                <li>
                  <i className="legend-outline" /> estado com cidade marcada
                </li>
              )}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
