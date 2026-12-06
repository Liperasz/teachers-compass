import { load } from 'cheerio';
import { OpeningKind, OpeningLevel } from '../shared/opening';
import { classifyKind, classifyLevel, isStatewide } from './classifier';
import { findCities } from './municipalities';
import { parseRegistrationPeriod } from './registration-period';

export const PCI_URL = 'https://www.pciconcursos.com.br/vagas/professor';

// vaga lida da página, antes de ir para o banco
export interface ParsedOpening {
  source: 'pci';
  externalId: string;
  title: string;
  organization: string;
  position: string;
  state: string;
  cities: string[];
  vacancies: number | null;
  maxSalary: number | null;
  educationLevel: string | null;
  registrationText: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  kind: OpeningKind;
  level: OpeningLevel;
}

// cada anúncio é um div.na (ou div.da quando está em destaque)
export function parsePciPage(html: string): ParsedOpening[] {

  const $ = load(html);
  const openings: ParsedOpening[] = [];

  $('div.na, div.da').each((_, element) => {

    const item = $(element);
    const link = item.find('div.ca > a').first();
    const externalId = link.attr('href')?.trim();
    if (!externalId) {
      return;
    }

    const title = clean(link.attr('title') ?? '');
    const organization = clean(link.text());
    const state = clean(item.find('div.cc').first().text()).toUpperCase();

    // div.cd = "N vagas até R$ X<br><span>cargo<br><span>escolaridade</span></span>"
    const details = item.find('div.cd').first();
    const summary = clean(details.contents().first().text());
    const position = clean(details.children('span').first().contents().first().text());
    const educationLevel = clean(details.find('span span').first().text()) || null;

    const registrationText = clean(item.find('div.ce').first().text().replace(/\s+/g, ' '));
    const period = parseRegistrationPeriod(registrationText);

    openings.push({
      source: 'pci',
      externalId,
      title,
      organization,
      position,
      state,
      // vaga estadual fica sem cidade: assim ela passa no filtro de qualquer cidade daquela UF
      cities: isStatewide(title, organization) ? [] : findCities(`${title} | ${organization}`, state),
      vacancies: parseVacancies(summary),
      maxSalary: parseSalary(summary),
      educationLevel,
      registrationText,
      registrationStart: period.start,
      registrationEnd: period.end,
      kind: classifyKind(title, position),
      level: classifyLevel(title, organization, position),
    });
  });

  return openings;
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

// "1.380 vagas até R$ 12.213,03" -> 1380 (cadastro de reserva e "Vagas até" ficam sem número)
function parseVacancies(summary: string): number | null {

  const match = summary.match(/^([\d.]+)\s+vagas?/i);

  return match ? Number(match[1].replace(/\./g, '')) : null;
}

function parseSalary(summary: string): number | null {

  const match = summary.match(/R\$\s*([\d.]+,\d{2}|[\d.]+)/);
  if (!match) {
    return null;
  }

  return Number(match[1].replace(/\./g, '').replace(',', '.'));
}

export interface ParsedDetail {
  // cidade que o próprio PCI associa ao anúncio (vem do mapa da página, com código do IBGE)
  city: string | null;
  // resumo do anúncio, que costuma citar a cidade ("no campus de Foz do Iguaçu")
  description: string;
  body: string;
}

// página de um anúncio: o mapa traz `var cidade={"codigo_ibge":...,"nome":"Foz do Iguaçu",...}`
export function parsePciDetail(html: string): ParsedDetail {

  const $ = load(html);
  const description = clean(
    $('#noticia .description').first().text() || $('meta[name="description"]').attr('content') || '',
  );

  const match = html.match(/var cidade=(\{.*?\});/);
  let city: string | null = null;
  if (match) {
    try {
      const data = JSON.parse(match[1]) as { nome?: unknown };
      city = typeof data.nome === 'string' && data.nome.trim() ? data.nome.trim() : null;
    } catch {
      city = null;
    }
  }

  // texto completo do anúncio (é onde aparecem os cargos e as disciplinas)
  const body = clean($('#noticia [itemprop="articleBody"]').first().text());

  return { city, description, body };
}
