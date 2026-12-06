import { classifyKind, classifyLevel, isStatewide } from '../src/sources/classifier';

describe('classifyKind', () => {

  it('separa concurso de seleção', () => {
    expect(classifyKind('Prefeitura de Jandira - SP abre concurso', 'Professor')).toBe('permanent');
    expect(classifyKind('IFC - SC abre processo seletivo', 'Professor substituto')).toBe('temporary');
    expect(classifyKind('Prefeitura de Biguaçu - SC abre seleções para a Educação', 'Vários Cargos')).toBe('temporary');
  });

  it('não chuta quando a manchete não diz', () => {
    expect(classifyKind('Prefeitura de Altair - SP abre três editais', 'Vários Cargos')).toBe('unknown');
  });
});

describe('classifyLevel', () => {

  it('prefeitura é educação básica mesmo com cargo de nome universitário', () => {
    expect(classifyLevel('Prefeitura de Praia Grande - SP abre concurso', 'Município de Praia Grande', 'Professor Adjunto I')).toBe('basic');
  });

  it('universidade é ensino superior', () => {
    expect(classifyLevel('USP abre concurso', 'USP - Universidade de São Paulo', 'Professor Titular')).toBe('higher');
  });

  it('instituto federal fica como não identificado', () => {
    expect(classifyLevel('IFMG abre seleção', 'IFMG - Instituto Federal de Minas Gerais', 'Professor substituto')).toBe('unknown');
  });
});

describe('isStatewide', () => {

  it('secretaria estadual vale para a UF inteira', () => {
    expect(isStatewide('Seduc-SP - Concurso Público oferece 5.000 vagas', 'Seduc - Secretaria da Educação do Estado de São Paulo')).toBe(true);
  });

  it('universidade estadual e prefeitura não', () => {
    expect(isStatewide('UERJ abre concurso', 'UERJ - Universidade do Estado do Rio de Janeiro')).toBe(false);
    expect(isStatewide('Prefeitura de Jandira abre concurso', 'Prefeitura de Jandira')).toBe(false);
  });
});
