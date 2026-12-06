import { findCities, searchMunicipalities } from '../src/sources/municipalities';

describe('findCities', () => {

  it('acha a cidade da prefeitura', () => {
    expect(findCities('Prefeitura de Jandira - SP abre concurso | Prefeitura de Jandira', 'SP')).toEqual(['Jandira']);
  });

  it('acha campus e cidades citadas na manchete', () => {
    expect(findCities('IFC - SC abre seleção no Campus Videira | IFC - Instituto Federal Catarinense', 'SC')).toEqual(['Videira']);
    expect(findCities('UEMASUL - MA abre vagas em Estreito e Açailândia', 'MA').sort()).toEqual(['Açailândia', 'Estreito']);
  });

  it('não confunde o nome do estado na instituição com a cidade homônima', () => {
    expect(findCities('UNIFAP abre concurso | UNIFAP - Universidade Federal do Amapá', 'AP')).toEqual([]);
    expect(findCities('IFRS abre seleção no campus Osório | Instituto Federal de Educação, Ciência e Tecnologia do Rio Grande do Sul', 'RS')).toEqual(['Osório']);
  });

  it('ignora palavras comuns que também são cidades', () => {
    expect(findCities('Prefeitura de Peabiru - PR abre vaga e cadastro reserva', 'PR')).toEqual(['Peabiru']);
  });

  it('entende grafias diferentes', () => {
    expect(findCities('Prefeitura de Passa-Quatro - MG abre concurso', 'MG')).toEqual(['Passa Quatro']);
    expect(findCities('Prefeitura de Luiz Antônio - SP abre seleção', 'SP')).toEqual(['Luís Antônio']);
  });
});

describe('searchMunicipalities', () => {

  it('aceita nome sem acento e com UF', () => {
    expect(searchMunicipalities('jandira')[0]).toEqual({ name: 'Jandira', state: 'SP' });
    expect(searchMunicipalities('bom jesus PI')[0]).toEqual({ name: 'Bom Jesus', state: 'PI' });
  });
});
