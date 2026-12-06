# teachers-compass

> A compass that points teachers to the public contests they want: watches Brazilian job boards and sends a Telegram alert when a matching one opens.

Como a bússola que não aponta para o norte, mas para o que você mais deseja: aqui ela aponta para a vaga de professor certa.

O **teachers-compass** acompanha concursos públicos e processos seletivos para **professor** no Brasil todo. Ele mostra as vagas num site com filtros (principalmente por cidade e UF) e avisa pelo **Telegram** quando abre uma vaga que passa nos filtros escolhidos.

Feito para uso pessoal: minha irmã usa no dia a dia e eu supervisiono. Não tem login, cadastro de usuários nem painel de administração, e isso é proposital: o site fica numa rede privada e só quem está nela acessa.

## O que ele faz

- **Coleta** a lista de vagas de professor do [PCI Concursos](https://www.pciconcursos.com.br/vagas/professor) nos horários configurados (e quando alguém abre o site). Cada anúncio novo tem a página lida uma vez para descobrir a cidade.
- **Site** com três abas:
  - **Vagas:** lista ao vivo, separada por prazo, com filtros por cidade, UF, tipo (efetivo ou temporário), nível (educação básica ou ensino superior), salário e prazo. Também filtra pela área (Matemática, Inglês, Educação Infantil...), lida da lista de cargos de cada anúncio. Cidades e UFs também podem ser escolhidas num mapa interativo do Brasil, que mostra onde há vagas abertas.
  - **Bot do Telegram:** filtros dos avisos (salvos sozinhos), prévia do que passa, quem recebe e horários das coletas.
  - **Histórico:** avisos enviados e registro de cada coleta.
- **Bot do Telegram:** manda uma mensagem para cada vaga nova que passa nos filtros (ou um resumo por coleta), avisa quando um prazo é prorrogado e lembra das inscrições que estão acabando. Os filtros principais também mudam por comando (`/city`, `/states`, `/subjects`, `/open`, `/soon`, `/search`, `/reminder`, `/clear`, `/pause`...).

Quando não dá para saber a cidade, o nível ou o tipo de uma vaga, ela não some: aparece com a marca "não identificado". Detalhes em [docs/features.md](docs/features.md).

## Stack

React + Vite no site, NestJS na API, MySQL 8 com Prisma, bot com grammY. Tudo em TypeScript, num monorepo com npm workspaces (`apps/api` e `apps/web`). Em produção é um container só para a aplicação (a API serve o site) e outro para o MySQL.

## Rodar no computador (desenvolvimento)

Precisa de Node.js 22 ou mais novo e Docker com Compose.

```sh
git clone git@github.com:Liperasz/teachers-compass.git
cd teachers-compass
cp .env.example .env              # troque as senhas; o token do bot pode ficar vazio por enquanto
npm install
npm run dev:db                    # sobe só o MySQL, em 127.0.0.1:3307
npm run db:migrate -w apps/api    # cria as tabelas
npm run dev:api                   # API em http://localhost:8110 (recarrega sozinha)
npm run dev:web                   # site em http://localhost:5173 (em outro terminal)
```

Abra http://localhost:5173. A primeira visita já faz a primeira coleta (leva alguns segundos); essa primeira coleta só registra as vagas, sem mandar avisos.

Testes (leitura da página, prazos, classificação, cidades e filtros):

```sh
npm test
```

## Criar o bot do Telegram

1. No Telegram, fale com o [@BotFather](https://t.me/BotFather), mande `/newbot`, escolha o nome e o username (precisa terminar em `bot`).
2. Copie o token e coloque no `.env`, em `TELEGRAM_BOT_TOKEN=`.
3. Reinicie a API. Mande `/start` para o bot.
4. No site, aba **Bot do Telegram**, aprove o chat em **Quem recebe**. Use **Enviar mensagem de teste** para conferir.

Opcional, também pelo @BotFather: `/setuserpic` com a imagem `apps/web/public/bot-avatar.png` (foto do bot), `/setname` para mudar o nome exibido e `/setdescription` para o texto que aparece antes do primeiro `/start`.

Só um processo pode usar o mesmo token por vez: se o bot estiver rodando no servidor, não rode a API no computador com o mesmo token (ou crie um segundo bot para testes).

## Rodar em produção (Docker)

```sh
cp .env.example .env              # senhas fortes e o token do bot
docker compose up -d --build
```

O container aplica as migrações do banco sozinho e serve site + API em `127.0.0.1:8110`. A porta fica presa no localhost de propósito: coloque um proxy reverso na frente (Caddy, Nginx...) e deixe o acesso só pela sua rede privada (por exemplo, Tailscale), porque o site não tem login. O bot do Telegram só faz conexões de saída, então não precisa abrir nenhuma porta. Mais detalhes em [docs/deployment.md](docs/deployment.md).

Para atualizar: `git pull && docker compose up -d --build`.

## Documentação

- [docs/features.md](docs/features.md): funcionalidades do site e do bot, e as regras dos filtros
- [docs/architecture.md](docs/architecture.md): estrutura do código, banco e fluxo da coleta
- [docs/data-sources.md](docs/data-sources.md): de onde vêm as vagas e como cada parte é extraída
- [docs/deployment.md](docs/deployment.md): desenvolvimento e implantação

## Fora do escopo (de propósito)

Login e contas, acesso público pela internet, inscrição automática em concursos, download de editais e app de celular (o Telegram já faz esse papel).
