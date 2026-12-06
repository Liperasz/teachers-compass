# Desenvolvimento e implantação

## Desenvolvimento
- Só o MySQL roda em container (`compose.dev.yml`, porta `127.0.0.1:3307`). A API (`nest start --watch`) e o site (Vite) rodam direto na máquina, com recarga automática. Os comandos estão no README.
- O Vite repassa `/api` para a API em `localhost:8110`.
- O `compose.dev.yml` dá ao usuário do banco permissão para criar bancos (`docker/dev-grants.sql`), porque o `prisma migrate dev` usa um banco temporário para comparar o esquema. Isso só vale no desenvolvimento.
- Mudou o esquema (`apps/api/prisma/schema.prisma`)? Rode `npm run db:migrate -w apps/api -- --name descricao-curta` para gerar a migração.
- `docker compose up -d --build` sobe a imagem final para testar como vai ficar no servidor. Antes, pare a API de desenvolvimento (a porta 8110 e o token do bot são os mesmos).

## Servidor
- Clone o repositório, crie o `.env` a partir do `.env.example` (senhas fortes, token do bot) e rode `docker compose up -d --build`.
- O `compose.yml` prende a porta do app em `127.0.0.1:8110` e não expõe o MySQL. Os dados do banco ficam no volume `db`.
- O container aplica as migrações pendentes (`prisma migrate deploy`) antes de subir.
- Na frente, um proxy reverso (Caddy, Nginx...) acessível só pela rede privada. Exemplo com Caddy:

  ```
  http://compass.exemplo {
      reverse_proxy 127.0.0.1:8110
  }
  ```

- O bot do Telegram só faz conexões de saída (long polling): não precisa de porta aberta nem de domínio público.
- Atualizar: `git pull && docker compose up -d --build`. Parar: `docker compose stop`. Logs: `docker compose logs -f app`.

## Segredos
- Ficam só no `.env` (fora do git): `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD`, `TELEGRAM_BOT_TOKEN`. O `.env.example` lista todas as variáveis.
