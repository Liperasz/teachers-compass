// baixa do IBGE os contornos dos estados e dos municípios e grava versões leves em public/maps
// uso: node scripts/fetch-maps.mjs (só precisa rodar de novo se o IBGE mudar a malha)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'maps');
const API = 'https://servicodados.ibge.gov.br/api';
const GEOJSON = 'formato=application/vnd.geo%2Bjson&qualidade=minima';
// 3 casas decimais dão ~100 m de precisão, mais que suficiente para clicar num município
const PRECISION = 1000;

async function getJson(url) {

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} em ${url}`);
  }

  return response.json();
}

// o d3-geo quer o anel externo no sentido horário (o GeoJSON do IBGE vem no anti-horário)
function signedArea(ring) {

  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    sum += (ring[i + 1][0] - ring[i][0]) * (ring[i + 1][1] + ring[i][1]);
  }

  return sum;
}

function fixRing(ring, exterior) {

  const rounded = ring.map(([x, y]) => [Math.round(x * PRECISION) / PRECISION, Math.round(y * PRECISION) / PRECISION]);
  const clockwise = signedArea(rounded) > 0;

  return clockwise === exterior ? rounded : rounded.reverse();
}

function fixGeometry(geometry) {

  const fixPolygon = (rings) => rings.map((ring, index) => fixRing(ring, index === 0));

  if (geometry.type === 'Polygon') {
    return { type: 'Polygon', coordinates: fixPolygon(geometry.coordinates) };
  }

  return { type: 'MultiPolygon', coordinates: geometry.coordinates.map(fixPolygon) };
}

async function main() {

  await mkdir(OUT_DIR, { recursive: true });

  const states = await getJson(`${API}/v1/localidades/estados`);
  const stateByCode = new Map(states.map((state) => [String(state.id), state]));
  const municipalities = await getJson(`${API}/v1/localidades/municipios`);
  const nameByCode = new Map(municipalities.map((municipality) => [String(municipality.id), municipality.nome]));

  // Brasil dividido por UF
  const brazil = await getJson(`${API}/v3/malhas/paises/BR?${GEOJSON}&intrarregiao=UF`);
  const brazilFeatures = brazil.features.map((feature) => {
    const state = stateByCode.get(feature.properties.codarea);
    return {
      type: 'Feature',
      properties: { code: feature.properties.codarea, state: state.sigla, name: state.nome },
      geometry: fixGeometry(feature.geometry),
    };
  });
  await writeFile(join(OUT_DIR, 'brazil.json'), JSON.stringify({ type: 'FeatureCollection', features: brazilFeatures }));
  console.log(`brazil.json: ${brazilFeatures.length} UFs`);

  // um arquivo por UF, com os municípios
  for (const state of states) {

    const data = await getJson(`${API}/v3/malhas/estados/${state.id}?${GEOJSON}&intrarregiao=municipio`);
    const features = data.features.map((feature) => ({
      type: 'Feature',
      properties: { code: feature.properties.codarea, state: state.sigla, name: nameByCode.get(feature.properties.codarea) },
      geometry: fixGeometry(feature.geometry),
    }));

    await writeFile(join(OUT_DIR, `${state.sigla}.json`), JSON.stringify({ type: 'FeatureCollection', features }));
    console.log(`${state.sigla}.json: ${features.length} municípios`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
