# Fontes de dados

Não existe API oficial de concursos no Brasil. As fontes abaixo foram pesquisadas em 06/12/2026.

## 1. PCI Concursos: fonte principal
- URL: https://www.pciconcursos.com.br/vagas/professor
- Cobre o Brasil todo numa página só, sem paginação. Em 06/12/2026 tinha 339 anúncios: SP 113, SC 48, MG 43, RS 23, PR 16, os demais com menos de 15.
- Não tem RSS nem API. O `robots.txt` permite `/vagas/`.
- Estrutura do HTML (cada anúncio é um `div.na`, ou `div.da` quando está em destaque):
  - `div.ca > a`: `href` = link do anúncio (usado como id), `title` = manchete, texto = órgão
  - `div.cc`: UF
  - `div.cd`: "N vagas até R$ X" / "Vagas até R$ X" / "Cadastro de reserva até R$ X", depois cargo e escolaridade
  - `div.ce`: período de inscrição. Formatos vistos: `DD/MM/AAAA`, `DD/MM/AAAA a DD/MM/AAAA`, `DD a DD/MM/AAAA`, `DD/MM a DD/MM/AAAA`, `Prorrogado até ...`, `Prorrogado de ... a ...`, `Reabertura de ... a ...`, `Reaberto até ...`
- Cuidados:
  - Cerca de 100 anúncios são "Vários Cargos" de prefeitura: o cargo não diz o nível, então o classificador usa a manchete e o órgão.
  - A cidade não vem em campo próprio. Sai do órgão ou da manchete (ex.: "Prefeitura de Jandira - SP", "campus Videira", "em Estreito e Açailândia"), procurando os nomes dos 5.571 municípios do IBGE daquela UF. Na amostra de 06/12/2026, 285 de 339 anúncios (84%) saíram com cidade; os outros são quase todos universidades e institutos federais que não citam cidade. Nomes de estado dentro do nome da instituição ("Universidade Federal do Amapá") e palavras comuns que também são cidades ("Reserva", "Salto") são ignorados.
  - A cópia da página usada nos testes está em `apps/api/test/fixtures/pci-professor.html`.
  - A página de cada anúncio (`/noticias/...`) traz a cidade num script do mapa (`var cidade={"codigo_ibge":...,"nome":...}`) e um resumo que costuma citar o campus. Ela é lida uma vez por vaga nova. Atenção: em órgão estadual esse dado é a sede (ex.: Seduc-SP aponta São Paulo), por isso é ignorado nesses casos.
  - Fazer poucas requisições (coletas agendadas + cache curto para o site + uma leitura por anúncio novo, com intervalo) e usar um User-Agent identificável.

## 2. Querido Diário: segunda fonte (fase futura)
- API pública e gratuita da Open Knowledge Brasil com o texto completo de diários oficiais municipais (cerca de 350 cidades, não todas).
- Endpoint `https://api.queridodiario.ok.org.br/gazettes` com `querystring`, `territory_ids` (código IBGE), datas, `excerpt_size`, `size`. Referência de uso: até 60 requisições por minuto.
- Vantagem: às vezes pega o edital no diário oficial antes dos sites de notícia.
- Desvantagem: texto livre, gera ruído. Serve melhor para cidades específicas do filtro do bot.

## 3. Concursos no Brasil: reserva
- https://concursosnobrasil.com/concursos/<uf>/ tem listas por estado, sem RSS.
- Usar só se o PCI mudar ou bloquear.

## Mapas: malha do IBGE
- Contornos dos estados e dos municípios da API de malhas do IBGE (`/api/v3/malhas`, qualidade mínima), com os nomes da API de localidades. Gravados com 3 casas decimais (cerca de 3 MB no total, um arquivo por UF).
- Para atualizar: `node apps/web/scripts/fetch-maps.mjs`.

## Descartadas
- APIs pagas de terceiros (ex.: wrappers no parse.bot): custo e dependência sem ganho real.
- Portais gov.br: só PDFs soltos por órgão, sem listagem consolidada.
