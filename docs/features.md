# Funcionalidades

## Site

### Aba "Vagas" (ao vivo)
- Ao abrir a página (ou clicar em "atualizar agora"), a API busca a fonte na hora e devolve a lista atual. Um cache curto (5 minutos ao abrir, 1 minuto no botão) evita bater na fonte a cada clique.
- Filtros numa coluna à esquerda (no celular, num painel aberto pelo botão "Filtros"), com a cidade primeiro.
- **Escolher no mapa** (aqui e na aba do bot): mapa do Brasil por UF, tingido pela quantidade de vagas abertas. Um clique no estado marca a UF inteira; dois cliques (ou o botão "Ver municípios") abrem os municípios daquele estado, com zoom e arraste. Clicar num município marca ou desmarca a cidade; passar o mouse mostra o nome e quantas vagas abertas ele tem. Os contornos são do IBGE e ficam no próprio site (`apps/web/public/maps`), um arquivo por UF, baixado só quando aberto. Os filtros ativos aparecem em cima da lista, cada um com um × para tirar. Ficam guardados no navegador.
- Ordenada por prazo, a lista é separada em faixas: encerra nos próximos 7 dias, em até um mês, depois.
- Cada vaga mostra também as áreas encontradas ("Matemática, Inglês") ou "área não identificada".
- Cada vaga mostra em destaque o local (cidade e UF, "todo o estado" para órgão estadual ou "cidade não identificada"), depois órgão (link para o anúncio), cargo, tipo, nível, escolaridade, salário máximo e número de vagas. O prazo fica na margem, em vermelho quando faltam até 3 dias.
- Filtros:
  - UF (várias) e cidades (várias, escolhidas da lista do IBGE com sugestão enquanto digita). UFs e cidades somam: "SC inteira + Jandira/SP".
  - tipo: efetivo (concurso) ou temporário (processo seletivo, substituto, contratação)
  - nível: educação básica ou ensino superior
  - área: Infantil e anos iniciais, Português, Matemática, Inglês, Espanhol, Ciências, Biologia, Física, Química, História, Geografia, Educação Física, Artes, Música, Filosofia, Sociologia, Ensino Religioso, Educação Especial, Libras, Computação, Engenharia, Administração e Economia, Direito, Saúde (cada botão mostra quantas vagas abertas têm aquela área)
  - salário mínimo
  - prazo: inscrições abertas, encerra em 7 dias, todas
  - busca livre por texto: procura no anúncio (manchete, órgão, cargo, escolaridade), no local e também na classificação, então "efetivo", "temporário", "educação básica" ou "ensino superior" acham as vagas classificadas assim mesmo quando o anúncio não usa essas palavras
- Ordenação: prazo mais próximo, salário, mais recentes.
- Marca de "novo" para vagas que apareceram desde a última visita (guardado no navegador).
- Indicador de quando foi a última coleta e se a fonte respondeu com erro.

### Aba "Bot do Telegram"
- Filtros próprios do bot, independentes dos filtros da aba Vagas: UFs, cidades específicas, tipo, nível, salário mínimo, palavras que devem ou não aparecer. São os mesmos que os comandos do bot alteram.
- Tudo é salvo sozinho meio segundo depois de cada mudança (sem botão de salvar).
- Prévia ao lado dos filtros: quantas vagas abertas passam agora e quantas apareceram hoje, com a lista.
- Liga/desliga os avisos sem desligar o serviço.
- Horários das coletas automáticas (ex.: 07:00 e 19:00) e formato: uma mensagem por vaga ou um resumo por coleta.
- Lembrete de prazo: quantos dias antes do fim das inscrições o bot lembra de novo das vagas que já mandou (padrão 2; dá para desligar).
- Chats que recebem os avisos (quem mandou `/start` para o bot aparece aqui para ser aprovado ou removido).
- Botão "Enviar mensagem de teste".

### Aba "Histórico"
- Vagas já avisadas pelo bot, com data do aviso.
- Registro das coletas: horário, fonte, quantidade encontrada, novas, erros.

## Bot do Telegram
O bot é onde ela tem mais controle, então os filtros principais também mudam por comando (o conjunto de filtros é um só, compartilhado com o site).

- `/start`: registra o chat (precisa ser aprovado no site antes de receber avisos e usar os comandos).
- `/filters`: mostra os filtros atuais.
- `/states SP MG`: define as UFs (`/states all` limpa).
- `/subjects`: mostra as áreas como botões para marcar e desmarcar; também aceita `/subjects matematica, ingles` ou `/subjects all` para limpar.
- `/city Jandira` (ou `Jandira SP`): adiciona uma cidade; se o nome existir em mais de uma UF ou estiver incompleto, mostra as opções como botões para tocar.
- `/remove_city Jandira`: remove uma cidade; sem nome, mostra as cidades atuais como botões.
- `/reminder 3`: lembra 3 dias antes do fim das inscrições (`/reminder 0` desliga).
- `/open`: vagas abertas que passam nos filtros, prazo mais próximo primeiro.
- `/soon`: só as que encerram nos próximos 7 dias.
- `/search texto`: procura nas vagas abertas, ignorando os filtros.
- `/pause` e `/resume`: desligam e ligam os avisos.
- `/clear`: apaga as mensagens da conversa. O Telegram só deixa um bot apagar mensagens das últimas 48 horas; as mais antigas ficam (o "Limpar histórico" do próprio Telegram apaga tudo).
- `/help`: lista os comandos.
- Aviso de vaga nova: órgão, cargo, UF/cidade, salário, inscrições até, tipo, nível, áreas, link.
- Avisa uma vez por vaga. Se o prazo for prorrogado, manda uma atualização curta.
- Lembrete de prazo: numa coleta, as vagas já avisadas que encerram dentro do número de dias escolhido (e ainda passam nos filtros) vão juntas numa mensagem "Inscrições acabando". Cada vaga é lembrada uma vez só.
- Tipo, nível, salário mínimo, palavras, horários e formato dos avisos ficam só no site.

## Áreas de ensino
A listagem do PCI só dá a manchete e o cargo ("Vários Cargos", "Professor"); as disciplinas aparecem no texto completo do anúncio, na lista de cargos ("Professor de Educação Básica II, Especialista em Inglês"). Na leitura da página de cada vaga, o sistema procura as áreas só logo depois de "professor", "docente", "magistério", "área de", "disciplina" ou "licenciatura", e cada trecho para no primeiro "(" ou ".". Assim cargos como "Médico" ou "Engenheiro Civil" da mesma página não viram área. A lista de áreas e os sinônimos ficam em `apps/api/src/shared/subjects.ts`.

## Campos não identificados
Quando não dá para saber o nível, o tipo, a área ou a cidade de uma vaga, ela **não** é descartada: passa nos filtros e aparece com a marca "não identificado" (ela confere no anúncio). Cidade não identificada passa quando a UF da vaga é uma das UFs escolhidas ou a UF de alguma cidade escolhida. Vaga de órgão estadual (Seduc, Secretaria de Estado) vale para a UF inteira e segue a mesma regra.

## Coleta automática
- Roda nos horários configurados, mesmo com o site fechado.
- Guarda cada vaga encontrada (identificada pelo link do anúncio) para saber o que é novo.
- A primeira coleta da história só registra as vagas, sem avisar (senão seriam centenas de mensagens).
