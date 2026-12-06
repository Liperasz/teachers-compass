import { readFileSync } from 'fs';
import { join } from 'path';
import { findSubjectByName, findSubjects } from '../src/shared/subjects';
import { parsePciDetail } from '../src/sources/pci-parser';

describe('findSubjects', () => {

  it('acha as disciplinas na lista de cargos do anúncio', () => {
    const detail = parsePciDetail(readFileSync(join(__dirname, 'fixtures/pci-detail-mirante.html'), 'utf8'));
    const subjects = findSubjects(detail.body);

    expect(subjects).toEqual(expect.arrayContaining(['early', 'english', 'pe', 'arts', 'special']));
    expect(subjects).not.toContain('physics');
  });

  it('usa a manchete de universidade e instituto federal', () => {
    expect(findSubjects('UERJ abre concurso público para professor adjunto de Ciência da Computação')).toEqual(['computing']);
    expect(findSubjects('IFPR - PR abre processo seletivo para professor substituto de História')).toEqual(['history']);
  });

  it('ignora cargos que não são de professor e frases comuns', () => {
    expect(findSubjects('Cirurgião Dentista Especialista em Odontologia (1 vaga)')).toEqual([]);
    expect(findSubjects('Os docentes contratados terão direito ao vale alimentação.')).toEqual([]);
    expect(findSubjects('Professor PEB II, Educação Física (1 vaga) Engenheiro Civil (1 vaga)')).toEqual(['pe']);
  });
});

describe('findSubjectByName', () => {

  it('aceita nome sem acento, começo do nome ou a chave', () => {
    expect(findSubjectByName('matematica')?.key).toBe('math');
    expect(findSubjectByName('Educação Física')?.key).toBe('pe');
    expect(findSubjectByName('ingles')?.key).toBe('english');
    expect(findSubjectByName('xyz')).toBeNull();
  });
});
