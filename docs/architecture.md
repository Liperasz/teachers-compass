# Arquitetura

## Visão geral

```
navegador (rede privada)
   │
   ▼
proxy reverso ──► container app (127.0.0.1:8110)
                     ├─ NestJS: API REST + serve o build do React
                     ├─ coletor do PCI (listagem + página de cada anúncio novo)
                     ├─ agendador (coletas nos horários configurados)
                     └─ bot do Telegram (long polling, só saída para a internet)
                          │
                          ▼
                   container db (MySQL 8, só na rede interna do compose)
```

## Stack
- **Front:** React + Vite + TypeScript. SPA simples, três abas (Vagas, Bot do Telegram, Histórico). O mapa usa d3-geo/d3-zoom em SVG (sem servidor de mapas externo) e é carregado só quando aberto. Os contornos do IBGE ficam em `apps/web/public/maps` e são gerados por `apps/web/scripts/fetch-maps.mjs`.
- **API:** NestJS + TypeScript. Pastas em `apps/api/src`: `sources` (coletor do PCI, classificador, cidades do IBGE, agendador), `openings` (vagas), `bot` (Telegram com grammY e avisos), `settings`, `history`, `shared` (filtros e tipos usados também pelo front).
- **Banco:** MySQL 8 com Prisma 7 (adapter `@prisma/adapter-mariadb`). Esquema em `apps/api/prisma/schema.prisma`; o cliente gerado fica em `src/generated` (fora do git).
- **Agendador:** `cron` com fuso `America/Sao_Paulo`, refeito sempre que os horários mudam.
- **Monorepo:** npm workspaces com `apps/api` e `apps/web`.
- **Docker:** um `Dockerfile` multi-stage que gera a imagem `app` (build do React servido pela API) e um `compose.yml` com `app` + `db`.

Next.js foi considerado, mas a coleta agendada e o bot precisam de um processo sempre rodando, que é o caso natural do NestJS. Com o React servido pelo próprio Nest, fica um container de aplicação só.

## Banco
- `openings`: id, source, external_id (link do anúncio), title, organization, position, state, cities (JSON, vazio quando não identificada), vacancies, max_salary, education_level, registration_text, registration_start, registration_end, kind (permanent/temporary/unknown), level (basic/higher/unknown), active (ainda aparece na fonte), first_seen_at, last_seen_at, notified_registration_end e notified_at (para detectar prorrogação), detail_checked_at (quando a página do anúncio foi lida).
- `bot_settings`: uma linha com os filtros do bot (JSON), horários, modo (por vaga/resumo), ligado/desligado, reminder_days (lembrete de prazo).
- `telegram_chats`: chat_id, nome, aprovado, criado em.
- `notifications`: opening_id, chat_id, sent_at, type (new = vaga nova, update = prorrogação, reminder = lembrete de prazo).
- `collection_runs`: source, started_at, finished_at, found, new_count, error.

## Fluxo da coleta
1. O coletor baixa a página da fonte e transforma em vagas normalizadas.
2. Um classificador por palavras-chave define `kind` e `level` (prefeitura = educação básica; instituto federal = não identificado). A cidade sai do título e do órgão, procurando os nomes dos municípios da UF na lista do IBGE (`sources/municipalities.json`).
3. Upsert por `(source, external_id)`; vagas novas ou com prazo alterado viram eventos.
4. Cada vaga nova tem a página do anúncio lida uma vez (1,5 s entre uma e outra): o PCI guarda ali a cidade do anúncio (dado do mapa, com código do IBGE), e o resumo costuma citar o campus. As cidades achadas somam com as da listagem. Órgãos estaduais (Seduc, Secretaria de Estado) ficam sem cidade, porque valem para a UF inteira. Vagas antigas que ainda não foram lidas entram numa fila em segundo plano.
5. Os eventos que passam nos filtros do bot viram mensagens para os chats aprovados.
6. A execução é registrada em `collection_runs`.

A aba Vagas usa o mesmo coletor sob demanda (com cache curto) e também grava o resultado, então o site e o bot sempre veem os mesmos dados.

## Segurança
- Sem login: a proteção é a rede. A porta fica presa em `127.0.0.1` e só o proxy reverso (acessível pela rede privada) chega nela. No desenvolvimento a API também escuta só em `127.0.0.1`.
- MySQL sem porta exposta para fora do compose.
- Token do bot e senha do banco só no `.env`.
- O bot só manda avisos para chats aprovados no site.
