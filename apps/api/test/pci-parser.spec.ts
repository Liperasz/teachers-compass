import { readFileSync } from 'fs';
import { join } from 'path';
import { parsePciDetail, parsePciPage } from '../src/sources/pci-parser';

// cópia da página salva em 06/12/2026 (339 anúncios)
const html = readFileSync(join(__dirname, 'fixtures', 'pci-professor.html'), 'utf8');
const openings = parsePciPage(html);

describe('parsePciPage', () => {

  it('lê todos os anúncios com UF e prazo', () => {
    expect(openings).toHaveLength(339);
    expect(openings.every((opening) => /^[A-Z]{2}$/.test(opening.state))).toBe(true);
    expect(openings.every((opening) => opening.registrationEnd !== null)).toBe(true);
  });

  it('identifica a cidade em pelo menos 80% dos anúncios', () => {
    const withCity = openings.filter((opening) => opening.cities.length > 0).length;
    expect(withCity / openings.length).toBeGreaterThan(0.8);
  });

  it('extrai os campos de um anúncio conhecido', () => {
    const jandira = openings.find((opening) => opening.title.startsWith('Prefeitura de Jandira'));
    expect(jandira).toMatchObject({
      organization: 'Prefeitura de Jandira',
      position: 'Vários Cargos',
      state: 'SP',
      cities: ['Jandira'],
      vacancies: 1380,
      maxSalary: 12213.03,
      registrationEnd: '2027-01-04',
      kind: 'permanent',
      level: 'basic',
    });
  });
});

describe('parsePciDetail', () => {

  // anúncio do IFPR em que a listagem não cita a cidade, mas a página do anúncio sim
  const detail = parsePciDetail(readFileSync(join(__dirname, 'fixtures', 'pci-detail-ifpr.html'), 'utf8'));

  it('lê a cidade do mapa da página', () => {
    expect(detail.city).toBe('Foz do Iguaçu');
  });

  it('lê o resumo do anúncio', () => {
    expect(detail.description).toContain('Foz do Iguaçu');
  });
});
