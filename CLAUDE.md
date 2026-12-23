# CLAUDE.md — Hexum

Guia de trabalho no repositório. Leia antes de mexer no código.

> Auditoria completa feita em 2026-09-19 sobre o commit `8c2eb51`; as correções
> foram aplicadas na sequência. A §6 registra o que foi corrigido e a §7 o que
> continua em aberto — e por quê.

---

## 1. O que é o projeto

Jogo de estratégia tática por turnos em tabuleiro hexagonal. Monorepo npm workspaces:

| Pacote | Conteúdo |
| --- | --- |
| `shared/` | Motor de jogo isomórfico em TS puro (regras, hex math, feitiços, artefatos, IA). Sem build próprio — é consumido como fonte. |
| `client/` | SPA Vite + React 19 + Zustand + Framer Motion + Tailwind v4. |

O PvP roda sobre Firebase (Auth anônima + Firestore) **direto do cliente**: não
existe servidor autoritativo. Veja §7 para o que isso implica.

### Comandos (todos a partir da raiz)

```bash
npm install
npm run dev          # servidor de desenvolvimento
npm run build        # tsc -b && vite build
npm run typecheck    # tsc -b
npm run lint         # ESLint — está limpo, mantenha assim
npm test             # testes do motor + do cliente
npm run test:rules   # firestore.rules no emulador (não precisa de credenciais)
```

`npm test` roda `shared` e `client`. Para um só: `npm run test:shared` ou
`npm run test:client`.

`npm run cliques` abre o jogo no navegador (precisa de `npm run preview` noutro
terminal e de um Chromium do Playwright) e confere UMA coisa, nos quatro
tamanhos de tela: **o que recebe clique recebe mesmo** — as 37 casas do
tabuleiro e as cartas da mão. Painel fixo com `pointer-events-auto` cobre alvo
sem pintar um pixel sobre ele, e nenhum teste unitário pega isso — jsdom não faz
layout. A carta é medida em quatro pontos, não só no centro: o que a cobria era
a borda, e pelo centro ela passava. Ver a armadilha do clique na §4.

`?lento=4` na URL (ou `localStorage.hexumLento = '4'`) roda a apresentação em
câmera lenta, para olhar no jogo um efeito de 120ms — o quadro congelado mede,
a lente deixa julgar. Multiplica `dur()`, nunca `DURACAO`: o orçamento continua
cobrando os valores de verdade.

`npm run marca` regrava `client/public/favicon.svg`, `client/public/manifest.webmanifest`,
`client/public/og.png` (1200×630) e `client/public/apple-touch-icon.png` (180×180)
a partir da geometria da marca (`client/src/art/marcaCaminhos.ts`) e dos tokens,
além de manter `<meta name="theme-color">` em `client/index.html` sincronizado com
`PEDRA[900]`. `-- --olho` escreve também a folha da marca e `-- --loja` rasteriza
os ícones de loja em `client/arte/`, fora do git. `art/marca.test.ts` falha se os
arquivos versionados divergirem.

`npm run pvp` joga uma partida PvP INTEIRA contra os emuladores do Firebase
(Firestore + Auth), com dois navegadores de verdade e dois logins anônimos
diferentes: cria a sala, entra pelo código, fecha o acordo de semente, joga de
um lado, passa o turno, joga do outro, e confere que os dois clientes
continuam com o mesmo tabuleiro. Aplica o `firestore.rules` versionado — as
MESMAS regras que vão para produção. É o único lugar onde o caminho de REDE do
PvP é exercitado: `test:rules` roda o emulador sem cliente, os testes de
unidade rodam o cliente sem rede, e o defeito que deixou o PvP quebrado desde
sempre (`undefined` em `gameState.winner`, que o Firestore recusa) morava
exatamente nesse vão. Precisa de Java e do Chromium do Playwright.
`npm run pvp:mao` sobe tudo e deixa você jogar nas suas duas abas — uma normal
e uma anônima, senão as duas pegam o mesmo login. O passo a passo de produção
está em [`PvP.md`](./PvP.md).

**O `npm run pvp` roda no CI, a cada push** (job `pvp-ponta-a-ponta`). Antes
ele só rodava quando alguém lembrava de chamá-lo na mão, ou seja, não guardava
nada: o teste que percorre o caminho inteiro existia e o caminho inteiro
continuava sem rede. O Playwright é instalado FORA da árvore e achado por
`NODE_PATH`, como no ambiente de desenvolvimento — ele não é dependência daqui,
e quem só vai rodar teste de unidade não precisa baixar navegador.

`/status` é a página de diagnóstico: abra `<url>/status` e ela responde, linha
por linha, se as credenciais estão no build, COM QUAL projeto do Firebase ele
fala, se o login anônimo entrou e — atrás de um botão — se dá para criar e
apagar uma sala. É o que troca "manda um print" por "abre /status e me diz o
que aparece".

`npm run test:rules` sobe o emulador do Firestore (precisa de Java) com um
project id `demo-`, aplica `firestore.rules` e verifica quem pode ler e escrever
o quê. Roda offline e entra no CI.

O jogo roda offline sem configuração nenhuma. Para o PvP, copie
`client/.env.example` para `client/.env` e preencha as credenciais do Firebase.

---

## 2. Arquitetura

```
shared/src/
  types.ts                 GameState, Unit, Buff, PlayerState
  hexMath.ts               coordenadas cúbicas (q,r,s), BOARD_RADIUS = 3, linha de visão
  gameEngine.ts            reducers: createInitialState, moveTo, attack, playCard,
                           heal, convert, offerCard, endTurn, cloneGameState
  unitBehaviors.ts         Strategy por classe (validateMove/validateAttack/applyDamage)
  spellHandlers.ts         SPELL_REGISTRY (11 feitiços)
  artifactHandlers.ts      ARTIFACT_REGISTRY (10 artefatos)
  artifactEffects.ts       artifactMods/artifactHas — lê os `passives` da carta
  cardLibrary.ts           UNIT_STATS, ARTIFACTS, SPELLS, descrições i18n
  aiEngine.ts              busca alfa-beta + tabela de transposição + orçamento de tempo
  getValidAttackTargets.ts helper de UI
  rng.ts                   a fonte de aleatoriedade: rng/setRng, withoutChance,
                           mulberry32/comSemente (semente) e o ÚNICO embaralhar
  sementeDaPartida.ts      commit-reveal: nenhum dos dois sorteia a partida
  testUtils.ts             fábricas de estado/unidade para os testes
                           (`redactStateFor` vive em gameEngine.ts)

tests/
  firestoreRules.test.ts   regras de segurança contra o emulador

client/src/
  art/tokens.ts            paleta, o corte de 30°, a grade, tipografia, espaço,
                           elevação e os dois TEMAS — FONTE ÚNICA da aparência
  art/tema.ts              aplica o tema e o `<html lang>` (`aplicarIdioma`); `varTema` leva a reserva junto
  art/Fundo.tsx            o fundo: gradiente + vinheta + trama vetorial
  art/UnitGlyph.tsx        os glifos das unidades (vetor, recolorível)
  art/glyphMap.ts          classe → glifo, como dado
  art/aro.ts               o aro da medalha: liso no p1, entalhado no p2
  art/AroEntalhado.tsx     os seis dentes, desenhados sobre o aro liso
  art/CardGlyph.tsx        os 21 glifos de carta (10 artefatos, 11 feitiços)
  art/cardGlyphMap.ts      id de carta → glifo, como dado
  art/Marca.tsx            ⚔ e ♥ como DESENHO, não emoji
  art/marcaCaminhos.ts     a GEOMETRIA da marca (campo, coroa, vazios) e o
                           texto do favicon — sem React e sem cor
  art/Logotipo.tsx         MarcaHexum (só a marca) e Logotipo (o lockup)
  art/Icone.tsx            os ícones do CHROME (menu, tutorial, botões).
                           NÃO é arte de jogo — ver §4
  ui/cartaDados.ts         id de carta → o que a carta mostra. UMA vez
  ui/cartaMedidas.ts       os três tamanhos da carta, em dado puro —
                           a grade de cartas lê a largura daqui
  ui/Carta.tsx             a carta: um componente, três tamanhos, três telas
  ui/Painel.tsx            a superfície cortada a 30°. Duas camadas: a aresta
                           é desenho, porque clip-path come o `border`
  ui/Botao.tsx             latao | neutro | fantasma — e só UM latão por tela
  ui/Abas.tsx              a barra segmentada (dificuldade, lobby, login)
  ui/Campo.tsx             o input, com aro de foco por boxShadow
  ui/BotaoFlutuante.tsx    FAB do celular e barra do desktop
  ui/Tipografia.tsx        Titulo e Rotulo — ONDE a Cinzel pode aparecer
  ui/Girando.tsx           "carregando", em hexágono e não em círculo
  ui/StatusPage.tsx        a rota `/status`: POR QUE o online não dá, para a
                           pessoa ler sozinha em vez de mandar print
  ui/statusDoSistema.ts    a situação de cada linha do /status, como regra pura
  ui/rotaDeStatus.ts       o predicado da única rota — sem router
  ui/RedeDeSeguranca.tsx   ErrorBoundary da raiz (recarregar, /status, limpar persist)
  ui/AvisoDeAbandono.tsx   faixa no rodapé quando o adversário sai ou silencia no PvP
  assets/fontes/           Inter + Cinzel no repositório (OFL 1.1)
  scripts/folhaDeContato.mjs  `npm run arte` — a folha de contato, o olho
                           oficial do projeto (lê os glifos do código)
  scripts/cliqueNoTabuleiro.mjs  `npm run cliques` — as 37 casas recebem
                           clique? A rede contra painel que come o tabuleiro
  scripts/marca.mjs        `npm run marca` — o favicon, a folha da marca e os
                           ícones de loja, todos do MESMO vetor
  art/motion.ts            a FONTE ÚNICA do TEMPO: DURACAO, SUAVIZACAO,
                           ORCAMENTO, o interruptor ANIMACOES_LIGADAS, o
                           RITMO (espera que não é animação) e a lente
                           LENTIDAO/dur() da câmera lenta
  art/efeitoMap.ts         classe → efeito e id de carta → efeito, como DADO
  animations/              as CINCO primitivas de efeito: Baque, Corte,
                           Projetil, Conjuracao, VeuDeNevoa — e
                           CamadaDeEfeitos, que desenha todas elas
  store/gameStore.ts       Zustand + persist + subscribeWithSelector
  store/combatActions.ts   wrappers que chamam o motor e agendam animações
  store/sandboxActions.ts  ferramentas do modo Sandbox
  store/animationActions.ts cadeias de setTimeout que aplicam o estado final
  store/actionGuard.ts     invalida callbacks de uma ação já superada
  board/HexUtils.ts        a projeção casa->pixel — UMA, de topo chato
  board/CamadaDeMira.tsx   a mira do alvo, ACIMA das peças — ver §4
  hooks/useBot.ts          gatilho do turno da IA
  hooks/useMultiplayer.ts  sincronização PvP, sinal de saída (`pagehide`) e vigia local
  hooks/pvpSync.ts         regra pura de aceitação de snapshot remoto
  hooks/abandonoDoAdversario.ts  regra pura de abandono no PvP (sem heartbeat)
  hooks/retomadaDePvp.ts   regra pura de retomada pós-F5 / aba morta no celular
  hooks/useAuth.ts         convidado (anônimo) ou Firebase, via VITE_AUTH_MODE
  firebase/*               config, auth, firestore
  firebase/diagnosticoPvp.ts  POR QUE o PvP não dá — como dado
  firebase/acordoDeSala.ts    em que passo do commit-reveal a sala está
  firebase/sementeLocal.ts    guarda a metade do host no `localStorage` durante o acordo
  firebase/paraFirestore.ts   tira os `undefined` — o Firestore recusa a
                           escrita INTEIRA por causa de um só
  scripts/pvpDeVerdade.mjs `npm run pvp` — uma partida PvP inteira contra os
                           emuladores, dois navegadores, dois logins
  board/, ui/, units/
```

**Fluxo:** clique → action do store → função pura do `shared` → `set({...newState})`.

---

## 3. Regras de ouro ao mexer aqui

1. **Regra de jogo muda em `shared/`, nunca no cliente.** O `client/` só orquestra
   chamadas e animações.
2. **Nunca coloque validação só em `getValidAttackTargets` / `getValidMoveCoordinates`.**
   Eles são helpers de UI. A regra tem que existir em `attack()` / `moveTo()` também —
   foi exatamente esse descolamento que fez o Provocar não valer para IA e PvP.
3. **Todo campo novo do `GameState` precisa entrar em `cloneGameState()`**
   (`shared/src/gameEngine.ts`). Quem esquece, perde o campo no primeiro reducer —
   foi o que aconteceu com `language` e matou toda a localização dos logs de combate.
4. **`getUnitCard` lança** para ids que não são de unidade. Use `tryGetUnitCard`
   sempre que o id puder ser de feitiço ou artefato.
5. **Erros de regra são `throw new Error(...)`** no motor e ficam com `console.warn`
   nos wrappers do store. Ao investigar "a ação não fez nada", olhe o console.
6. **Escreva teste em `shared/` ao tocar no motor.** A suíte cobre os bugs já
   corrigidos e é a rede que impede a reincidência.
7. **`npm run lint` está em zero.** Não reabra o débito.

---

## 4. Armadilhas específicas deste código

Cada linha aqui é uma REGRA. A história que a originou — o que quebrou, como
apareceu, o que foi medido — está em [`Armadilhas.md`](./Armadilhas.md), na
entrada de mesmo título. **Leia a entrada da área antes de mexer nela:** a
regra diz o quê, a história diz por quê, e foi ignorar o porquê que trouxe a
metade destes defeitos de volta uma segunda vez.

### Motor e IA

- **A unidade da busca da IA é a AÇÃO, não o turno.** A negação do negamax em
  `aiEngine.search()` é **condicional** (`next.currentTurnPlayerId === me`).
- **`evaluateState` é soma-zero.** Termo novo se calcula para os dois lados,
  dentro de `calculateSideValue`. Há teste.
- **Ordenação de jogadas é CORRETUDE, não velocidade.** `INNER_BREADTH` corta
  **depois** de ordenar: jogada mal ordenada não é avaliada por último, é
  descartada.
- **Nunca `Math.random()` dentro de um redutor.** Use `rng()`
  (`shared/src/rng.ts`); a busca roda dentro de `withoutChance()`. E
  **embaralhar é `embaralhar()`, o único Fisher-Yates do projeto**: havia três
  cópias e duas chamavam `Math.random()` direto, então a MONTAGEM da partida
  ficava fora de qualquer semente. O `Math.min(i, …)` lá dentro não é paranoia:
  `withoutChance` põe `rng = () => 1`, e sem o teto o sorteio escreve em
  `out[i+1]` — fora do array.
- **A PARTIDA PODE SER SEMEADA, E A SEMENTE DESLIGA SOZINHA.**
  `createInitialState(recipes, semente)` roda a montagem inteira dentro de
  `comSemente` — baralhos, mãos iniciais e até o `matchId` saem da semente,
  porque "os dois estados batem?" só é pergunta respondível se NENHUM campo
  for aleatório. Sem semente nada muda (`Math.random`). A semente é
  pré-requisito de verificar jogada no PvP, não enfeite: sem ela o meu redutor
  proca Atordoar onde o do adversário não procou e os estados divergem sem
  ninguém ter trapaceado.
- **Todo turno passa por `beginTurnFor`**, inclusive o primeiro do p1. Etapa
  nova de início de turno entra ali, não em `advanceToNextPlayer`.
- **`END_PHASE` é o turno PARADO no limite de mão**, não um fim de turno.
  Chamar `endTurn` nela é no-op de propósito; só `discardCard` retoma.
- **Sandbox relaxa regras nos wrappers** (`combatActions`), não no motor. O
  motor só conhece a flag `sandboxMode`.
- **Medição no motor NÃO cobre o caminho do cliente.** Ganho de IA só vale
  medido com `runAiTurn` (`store/aiTurn.test.ts`) ou no navegador.
- **`END_TURN` NÃO PODE SER PODADO EM `search`.** `scoreAction` dá 0 a ela — o
  menor valor da tabela — e o nó interno corta em `INNER_BREADTH` DEPOIS de
  ordenar. Em 38% das posições de uma partida há mais de 12 ações legais, e lá
  a única ação que PASSA A VEZ caía fora: a busca explorava só o próprio
  encadeamento e nunca via o adversário responder. `search` reinsere END_TURN
  quando o corte a descarta. Quem mexer na ordenação ou na largura tem que
  manter essa reinserção — é o mesmo gênero de falha da busca que não trocava
  de lado, só que por poda em vez de por geração.
- **O relógio é de XADREZ**: orçamento da partida inteira (`MATCH_TIME_MS`),
  descontado só de quem joga, zerar é derrota. O cliente mede delta de
  `Date.now()`, não conta ticks, e o relógio para durante animação.
- **Cada classe à distância tem a SUA trajetória, de propósito.** Lanceiro
  `blockers: 'tudo'`, Arqueiro `'estruturas'`, Alquimista não chama
  `checkTrajectory`. Não uniformize.
- **O CAVALO MARCHA EM LINHA RETA, E NÃO PULA.** O movimento normal do
  Cavaleiro são as seis direções retas, até `maxMoveDist` (2 de base). O L
  morreu duas vezes, pelos dois motivos que uma forma pode ter: o CURTO
  (distância 2, fora de linha) conservava `(q−r) mod 3`, a cor do hexágono, e
  prendia a peça em 13 das 37 casas — um bispo, não um cavalo; o LONGO
  (distância 3, fora de linha) alcançava as 37, mas **lia como salto**: a peça
  reaparecia três casas adiante, e nenhum dos três caminhos mínimos dava para
  ver. A reta alcança as 37 e se deixa VER andar, que é a outra metade do
  requisito. Ela continua chamando `bloqueiaCaminho`: casa de chegada livre
  **não** autoriza o caminho, e com duas casas o meio é um só — a prova cabe
  numa peça. A Investida tem a MESMA forma, uma casa mais longe, e o que a
  distingue deixou de ser o desenho e passou a ser o preço: +2 de dano, chance
  de Atordoar, **o turno inteiro**. **A Investida é EXCLUSIVA** — ou anda e
  ataca, ou investe —, e isso é dado na behavior (`especialConsomeOTurno`),
  não um `if` de classe no redutor. Quem ainda reparte o anel é o Assassino:
  as 6 casas a distância 2 FORA de linha são só do Salto, e as 12 em linha até
  2 são a marcha.
- **O SALTO DO ASSASSINO TAMBÉM É O TURNO INTEIRO**, pela mesma razão e com a
  mesma flag. Habilidade que anda E bate soma ao turno normal se ninguém a
  barrar: sem `especialConsomeOTurno`, o Assassino andava 1 casa, saltava 2,
  batia com +2 e ainda se reposicionava — 3 casas de deslocamento, 4 de dano e
  um Sangramento numa rodada só, enquanto a Investida, que faz estritamente
  menos, já pagava o turno. A regra é: **toda behavior cuja habilidade
  desloca E ataca leva a flag.** É a pergunta a fazer quando entrar a próxima.
  O texto da carta diz o preço nos dois idiomas, como o do Cavaleiro.
- **ANDAR MAIS DE UMA CASA SE DESENHA CASA POR CASA** (`marchaDePeca`, em
  `art/motion.ts`). Interpolar de A a C passa pelo centro de B — a geometria
  é a mesma —, mas passa EM VELOCIDADE: a peça atravessa o meio no auge da
  mola, sem nunca estar nele, e o olho lê salto. A marcha reparte o percurso
  em trechos iguais (`times`), um `DURACAO.passo` por casa, e a peça POUSA em
  cada uma — medido no navegador: 20px por quadro no trecho, 5px nos dois
  quadros do meio. O tempo é por CASA e não por lance, senão quem anda mais
  longe anda mais depressa, que é de novo salto. Quem anda uma casa só segue
  na mola de sempre, e o Salto do Assassino também — ele é salto de propósito.
- **O CORCEL ESTENDE DISTÂNCIA, NÃO ABRE FORMA.** `maxMoveDist` só tem onde
  entrar numa regra que fala em distância. O L não falava ("exatamente 3, fora
  de linha") e por isso deixava o Cavaleiro de fora; a marcha fala, e o Corcel
  voltou a valer para ele — a terceira casa, no mesmo eixo. No Lanceiro e no
  Arqueiro vale igual: estende o eixo permitido em vez de abrir direção nova.
  No Lanceiro estende **só a coluna**: a diagonal da frente é sempre de uma
  casa.
- **O LANCEIRO É PEÃO, E PEÃO TEM LADO.** Ele anda na coluna (↑↓, 1 casa) OU
  avança 1 casa numa das duas diagonais da FRENTE, e bate nas 4 diagonais (até
  2). **Andar e bater têm que se SOBREPOR**: na 7.10 os dois eixos eram
  disjuntos — elegante no papel —, e com isso `q` nunca mudava e cada Lanceiro
  morria na coluna em que nasceu, 7 das 37 casas. Avançar nunca aproximava do
  que ele ameaça, que é justamente a tensão que faz o peão do xadrez valer
  alguma coisa. A frente sai de `ehParaFrente`, que lê a ALTURA NA TELA
  (`2r + q`) e não `r` sozinho — a diagonal ↖ mantém `r` e mesmo assim sobe. O
  lado vem do `playerId` porque vem da formação inicial, e há teste amarrando
  os dois.
- **SÓ O LANCEIRO NOMEIA UM EIXO, E POR ISSO SÓ ELE GIRA COM O TABULEIRO.**
  Com o topo chato, `q` travado é a COLUNA (↑↓) e `r`/`s` travados são as duas
  diagonais rasas. O Arqueiro anda só nas diagonais, nos dois sentidos — ele é
  o único que anda para as diagonais de TRÁS. Os helpers são `ehColuna`,
  `ehDiagonalRasa` e `ehParaFrente`, e são o ÚNICO lugar onde a regra encosta
  na orientação:
  quando a grade era de bico para cima, a mesma letra queria dizer outra coisa
  na tela, e a peça mudou de caráter sem ninguém ter mexido nela.
  `movimentoDasPecas.test.ts` trava a forma pela DIREÇÃO NA TELA, não pela
  letra, para que o próximo giro falhe em vez de passar batido.
- **A FORMAÇÃO INICIAL É UMA CUNHA, E ELA NÃO MORA NA PONTA**
  (`createInitialState`). O Rei em `(0,2)` e `(0,-2)` — uma casa ANTES da
  ponta, com a ponta vazia às costas dele —, um Lanceiro em cada diagonal da
  FRENTE, e a casa da COLUNA vazia entre os dois. A forma é a mesma desde a
  7.11; o que mudou na 7.19 foi o lugar. **Na ponta ela era um corredor:**
  aquela casa tem só TRÊS vizinhas dentro do tabuleiro, os Lanceiros ocupavam
  duas, e sobrava UMA — então toda partida abria igual, o Rei não tinha para
  onde recuar, e bastava o adversário ocupar aquela casa para ele abrir o turno
  sem poder invocar nada. Uma casa para dentro são seis vizinhas, duas
  ocupadas, **quatro livres**: a coluna da frente, a ponta atrás e as duas
  diagonais de trás. Desde que o Lanceiro virou peão (7.10), nascer na coluna
  do Rei é tapar a casa por onde a cunha avança — isso continua valendo. O p2
  é a coordenada negada, então a mesma cunha lê ↖/↗ no p1 e ↙/↘ no p2: o teste
  trava a FORMA (uma diagonal de cada lado, coluna livre no meio, apontando
  para dentro) e o LUGAR (a 2 do centro, com a ponta vazia atrás), não as setas
  de um dos lados.
- **`Mago` é apelido de `Alquimista`.** Não existe unidade `Mago` invocável.

### A regra mora em um lugar só

- **Efeito passivo de artefato é DADO**, declarado em `passives`
  (`cardPool.ts`) e lido por `artifactMods`/`artifactHas`. Não crave
  `includes('art_…')`.
- **REALCE NÃO MENTE.** Helper de UI obedece à regra inteira — mana, alcance,
  bordas, caminho —, senão ele acende a casa e o motor recusa o clique depois.
  E a regra continua existindo no redutor também (§3.2).
- **O EFEITO É UM CAMPO SÓ (`efeitoAtivo`), e quem escolhe é DADO**
  (`art/efeitoMap.ts`, ao lado de `glyphMap` e `cardGlyphMap`). Efeito novo é
  linha de mapa, não campo de store. Teste trava quantas cartas dividem o mesmo
  desenho.
- **A CARTA É UMA SÓ** (`ui/Carta.tsx`) **e a leitura do id também**
  (`ui/cartaDados.ts`). `dadosDaUnidade` existe à parte porque a Muralha em
  campo tem `cardId: 'spl_muralha'`. Tipo de carta se diz pelo CORTE e pela
  FAIXA, nunca por cor de fundo.
- **A CARTA TEM UMA PROPORÇÃO, E É UMA SÓ**: `PROPORCAO_DA_CARTA` = 1,4
  (pôquer), piso de altura em `ui/Carta.tsx` e largura de desenho em
  `ui/cartaMedidas.ts`. Quem monta grade de cartas mede a COLUNA pela carta
  (`repeat(auto-fill, minmax(larguraDaCarta(...), 1fr))`), nunca a carta pela
  coluna: `esticar` dentro de colunas fixas dá largura por fora e altura por
  dentro, e a proporção fica sem dono — foi assim que o construtor chegou a
  242×201, uma carta DEITADA. `esticar` é só para contêiner que MANDA na
  largura (a barra de detalhe do celular).
- **O FIRESTORE RECUSA `undefined`, E RECUSA A ESCRITA INTEIRA**
  (`firebase/paraFirestore.ts`). `syncAction` publicava
  `winner: fullState.winner ?? undefined` e o Firestore respondia *"Unsupported
  field value: undefined (found in field gameState.winner)"*, jogando fora o
  `updateDoc` todo — ou seja, **o PvP nunca passou da criação da sala**: os dois
  entravam e nenhuma jogada subia. O erro saía só no console de quem jogava, e
  nenhum teste o alcançava (jsdom não tem Firestore; o emulador era testado sem
  cliente). Todo estado que vai para o Firestore passa por `semIndefinidos`, e é
  RECURSIVO de propósito: `winner` era só o primeiro: `lastActionVfx` e
  `efeitoAtivo` são opcionais pelo mesmo caminho, e cada campo opcional novo
  seria outra vez a mesma escrita recusada, descoberta tarde. Campo que precisa
  ser apagado no servidor usa `null` ou `deleteField()`, nunca `undefined`.
  **A rede é `npm run pvp`** — teste unitário não alcança isto.
- **NO PVP, NENHUM DOS DOIS SORTEIA A PARTIDA** (`shared/sementeDaPartida.ts`
  + `firebase/acordoDeSala.ts`). O host chamava `createInitialState()` e
  publicava o resultado: montava e embaralhava OS DOIS baralhos, então um
  cliente adulterado refazia o sorteio até a mão sair boa — e um baralho
  embaralhado é tão plausível quanto qualquer outro, não havia o que notar.
  Hoje cada lado sorteia metade da semente, o host publica só o SHA-256 da
  dele (passo 1), o guest publica a sua aberta (passo 2), o host revela
  (passo 3) e os dois conferem. **O estado inicial não atravessa mais a
  rede**: `iniciarPartidaPvp(semente)` monta a mesma partida nos dois
  clientes, e `gameState` nasce `null` na sala.
  Três coisas que parecem detalhe e não são: **o compromisso é imutável**
  (regra do Firestore *e* fixado no cliente) — podendo reescrevê-lo, o host
  troca compromisso e revelação juntos depois de ver a metade do guest e a
  conferência passa, porque os dois valores são dele; **as duas metades são de
  escrita única**, senão o mesmo ataque roda pelo outro lado; e **o passo se lê
  do DOCUMENTO**, nunca de uma máquina de estados na memória de cada cliente —
  duas memórias, e qualquer desencontro de rede faz um achar que já acordou e o
  outro ainda esperar. O que isto NÃO resolve: o host pode CALAR no passo 3,
  porque já viu que partida sairia. Entre dois clientes não há conserto —
  abandono quem arbitra é servidor (dívida 1).
- **O PVP DIZ POR QUE NÃO DÁ, E O MOTIVO É DADO** (`firebase/diagnosticoPvp.ts`).
  "Erro ao criar sala. Tente novamente." era mentira em dois dos quatro casos:
  sem credenciais do Firebase, ou com o login anônimo desligado no console,
  tentar de novo nunca ia resolver. `useAuth` cai no convidado LOCAL nesses
  dois casos e devolve um `user` verdadeiro, então o menu e a sala ofereciam o
  botão. Hoje `disponibilidadeDoPvp` responde ANTES do clique (e o formulário
  vira aviso), `motivoDaFalha` classifica o que falhou DEPOIS, e
  `CHAVE_DO_MOTIVO` amarra motivo → frase num `Record` exaustivo: motivo novo
  não compila sem o seu texto nos dois idiomas. `catch {}` sem `err` aqui é
  defeito — o motivo também vai para o console.
  **E a pessoa pode perguntar sozinha**, em `/status` (`ui/StatusPage.tsx`):
  as duas primeiras linhas são de graça (leem configuração e sessão), e a
  terceira ESCREVE no banco, então fica atrás de BOTÃO — um link de `/status`
  passado para meia dúzia de pessoas não pode queimar cota a cada visita. A
  situação de cada linha é regra pura (`ui/statusDoSistema.ts`), como o
  `pvpSync.ts`; a tela é só desenho. A sonda de escrita mora em
  `firestore.ts`, ao lado de `createLobby`, porque o que ela prova é que
  AQUELE documento passa pelas regras — molde copiado para outro arquivo
  deriva do original sem ninguém notar. E ela não escreve no índice de
  códigos: a regra de `lobbyCodes` proíbe `delete`, então uma sonda que o
  criasse deixaria lixo a cada clique.
- **`LOCALHOST` NÃO QUER DIZER A MESMA COISA EM TODA MÁQUINA**, e **cano
  canalizado tem que ser LIDO**. Sem `--host`, o Vite escuta em `localhost` e
  quem resolve o nome é o sistema: `::1` onde há IPv6 (o runner do GitHub),
  `127.0.0.1` onde não há (este contêiner). O `pvpDeVerdade.mjs` procurava num
  endereço cravado, então o teste passava aqui e estourava no CI — e a
  mensagem era "o preview não subiu em 30s", porque a saída do filho era
  canalizada e descartada: **zero** linhas do preview em 517 de log. Quem sobe
  um processo DIZ o endereço (`--host 127.0.0.1`) e LÊ o que ele fala, pondo
  isso na mensagem de erro. Cano não lido também trava o filho quando o buffer
  enche. Teste que só roda numa máquina está testando a máquina junto.
- **A MARCA SAI DE UM VETOR SÓ** (`art/marcaCaminhos.ts`). Não desenhe o
  favicon à mão: `npm run marca` o gera, e há teste comparando.
- **O TABULEIRO É DE TOPO CHATO, EM TODA TELA** — `GIRO_DO_TABULEIRO` em
  `art/tokens.ts` (a aparência sai dos tokens, e `art/` não importa de
  `board/`), com a única `hexToPixel` em `board/HexUtils.ts`. Houve uma versão que escolhia
  a orientação pela forma da caixa e rendia 9% a mais de casa no desktop —
  mas o tabuleiro é a cara do jogo, e girava ao vivo quando a janela mudava
  de forma. O que o desktop perde se recupera no `viewBox` e na reserva de
  baixo, não virando a grade (medido: 526×582, contra 609×550 de antes).
  **O hexágono da MARCA não acompanha**: o padrão de `pontosHexagono*` é
  bico para cima, e girar o padrão gira o favicon. Quem desenha hexágono que
  tem que combinar com a CASA lê `GIRO_DO_TABULEIRO` — e hoje são dois: o
  tile (e o realce, a mira e os efeitos) e o selo do cursor BLOQUEADO, que
  diz "nesta casa não". O corte do selo anda junto, porque ele corre de
  VÉRTICE a vértice; das três direções do topo chato só a horizontal lê como
  proibição a 28px, que é o tamanho em que o cursor existe.
- **DE TOPO CHATO NÃO EXISTE VIZINHO À DIREITA.** As setas horizontais têm
  sempre dois candidatos empatados, então `hexNaDirecao` desempata pelo eixo
  PERPENDICULAR à seta, com âncora guardada, e por coordenada quando o empate
  é exato — nunca pela ordem do mapa.

### Simulação e apresentação

- **Quando um wrapper volta, o estado de jogo JÁ É FINAL.** Dano, morte, mana,
  mão e fim de partida estão aplicados. A animação que vem depois é desenho, e
  pode ser cortada ou cancelada sem perder nada.
- **Animação NÃO escreve estado de jogo.** Nada dentro de um `setTimeout` de
  animação toca `boardUnits`, `players`, `currentPhase` ou `winner`.
- **O morto fica na tela por `dyingUnits`**, que é estado de VISTA: não entra
  no `GameState` nem no `persist`, e o caminho de clique não o consulta —
  corpo não se seleciona nem se ataca.
- **O TEMPO SAI DE `art/motion.ts`.** `DURACAO` é animação e tem teto cobrado
  por `ORCAMENTO`; `RITMO` é espera que não é animação e fica fora do orçamento.
  **`setTimeout` com número cravado reprova** — há varredura.
- **O LOG TRADUZ, MAS SÓ `addCombatLog` SABE DISSO.** O motor lê
  `state.language`; `addLog` (store) recebe TEXTO PRONTO, então quem chama é
  quem escolhe o idioma. Bastava a linha de fim de turno cravada em inglês —
  uma por turno, a mais repetida do log — para a narração inteira parecer não
  traduzida. Frase nova no store nasce com os dois idiomas.
- **A PARTIDA DIZ POR QUE ACABOU, e diz UMA vez, DEPOIS do golpe.** O anúncio
  mora numa inscrição única em `currentPhase` (`gameStore.ts`), e não nos
  quatro lugares que terminam partida. E espera `RITMO.anuncioDeFim`: o estado
  já é final quando o wrapper volta, então a fase vira GAME_OVER no instante
  do clique — anunciar ali punha o fim da partida ACIMA do golpe que matou o
  rei, e o log contava a partida de trás para frente.
- **Efeito novo responde à pergunta do orçamento** (`Design_Visual.md` §9): o
  que eu informo que o estado final não informa?
- **`prefers-reduced-motion` tem DUAS metades**: a regra do `index.css` (só
  CSS) e `MotionConfig reducedMotion="user"` em `main.tsx` (framer-motion).
- **Animação de 120ms não se olha em print** — se olha em quadro congelado
  (SVG serializado no meio do efeito) ou no jogo com `?lento=N`.

### Aparência

- **A APARÊNCIA SAI DOS TOKENS** (`art/tokens.ts`) e a arte é vetor. Nenhum
  arquivo de `art/`, `ui/`, `animations/` ou o `App` nomeia cor — há varredura
  (`ui/superficie.test.ts`), e a única isenção é o logotipo do Google.
- **COR DE JOGADOR FALA DE JOGADOR.** Dono = esmalte (`esmalteDe`); recurso,
  ação principal e urgência = latão; moldura e texto = chaves `moldura*`. O par
  verde/roxo está APOSENTADO, inclusive no texto dos logs — há varredura
  (`ui/corDeJogador.test.ts`).
- **FORMA NÃO SEPARA SOZINHA A 22px.** O custo de mana (hexágono) e a
  contagem de cópias (quadrado cortado) eram os dois de LATÃO, nos dois
  cantos de cima da carta, e liam como o mesmo par de números dourados.
  Latão é RECURSO; quantas cópias estão na receita é CHROME do construtor, e
  veste `moldura*`. Antes de confiar só na forma, pergunte em que tamanho o
  sinal existe de verdade — é a mesma lição do selo do cursor a 28px.
  **E o selo é CLARO** (`molduraTextoFraco`), não escuro: ele mora em
  `top:-6, right:-6`, quase todo FORA da carta, então quem o lê é a PÁGINA.
  De `molduraAlta` (PEDRA[800]) sobre a página `moldura` (PEDRA[900]) sobram
  sete pontos de luminância e o selo some. Sinal que encavala duas superfícies
  tem que separar das DUAS — e o cinza do meio faz isso sem virar a coisa mais
  clara do canto, que é o que o branco faz (lê como botão de fechar).
- **SINAL É FORMA, NÃO COR**, e sobrevive a `grayscale(1)`. Realce novo precisa
  de forma própria e de `data-realce` no nó. **Estado é da PEÇA, não da casa**:
  desenha no anel, com glifo em `art/BuffGlyph.tsx`.
- **SINAL DE CASA OCUPADA PRECISA DE CAMADA PRÓPRIA.** A mira do alvo é o
  único realce que não mora no `HexGrid` (`board/CamadaDeMira.tsx`, entre o
  `UnitLayer` e os efeitos), e o motivo é que **alvo é SEMPRE casa ocupada**:
  desenhada junto do tile, ela ficava inteira embaixo da medalha e sobrava um
  fiapo num canto. O sinal existia no DOM, passava nos testes e não chegava ao
  olho. Daí também o `AFASTAR` > 1 em `tracosDaMira`: na BORDA, que é o que a
  medalha, redonda, não ocupa. Esse número já valeu 1,06 (invadia a vizinha, e
  o tile dela pintava por cima) e 0,97 (no miolo, debaixo da peça) — os dois
  eram o mesmo erro de camada, não de geometria. **Antes de encolher um
  realce, pergunte quem o está cobrindo**: se for a peça, o lugar dele é outra
  camada. `tabuleiroCheio.test.tsx` trava a ORDEM de desenho, não só a
  existência dos traços.
- **PULSO NÃO É EFEITO, E TEM TABELA PRÓPRIA** (`PULSO`, em `art/motion.ts`).
  `DURACAO` tem teto cobrado por `ORCAMENTO` porque o jogador espera o efeito
  passar; um pulso fica no ar enquanto o sinal existe e ninguém espera por
  ele — cobrar o mesmo teto o faria piscar rápido demais e virar alarme. E
  **respiração não chega a zero** (`OPACIDADE_DA_MIRA`, piso 0,55): a mira
  acende em 3 a 6 casas ao mesmo tempo, e sinal que apaga some justo no
  instante em que se olha para ele. SMIL não obedece à regra de CSS que zera
  animação, então todo `<animate>` vai guardado por `ANIMACOES_LIGADAS`, e o
  `dur` sai de `segundos(PULSO.…)` — nunca de um `"3s"` cravado no JSX.
- **O DONO DA PEÇA TAMBÉM É FORMA**: aro liso no p1, entalhado no p2
  (`art/aro.ts`). Só `aroEhEntalhado` pergunta quem é o dono.
- **DETALHE INTERNO DO GLIFO É BURACO** (`fillRule="evenodd"`), nunca mancha
  escura por cima.
- **A SUPERFÍCIE É CLARA e o TEMA é troca de token.** Nenhum componente
  pergunta "estou no escuro?": todos leem `varTema(...)`. Não crave
  `clip-path` à mão — `corteCss` e `pontosHexagonoChanfrado`.
- **A MOLDURA SAI DE CINCO PRIMITIVAS** (`Painel`, `Botao`, `Abas`, `Campo`,
  `BotaoFlutuante`). A aresta é CAMADA, não `border` (o `clip-path` come a
  borda), e só UM latão por tela.
- **A DISPLAY É CINZEL, e só por `ui/Tipografia.tsx`.** Número e nome de carta
  não passam por ali.
- **EMOJI É FONTE DE TERCEIRO.** Dado de regra é desenho (`art/Marca.tsx`).
- **`art/Icone.tsx` é o QUARTO conjunto, e não é arte de jogo.** Não decore
  botão com `Marca` nem `BuffGlyph`.
- **A folha de contato (`npm run arte`) é o OLHO; o jogo é o ÁRBITRO.** Teste
  unitário aqui cobre fiação; "está bom" se vê, e os dois medem coisas
  diferentes.

### Layout e toque

- **PAINEL FIXO COME CLIQUE E NÃO DEIXA RASTRO.** Faixa que atravessa a tela
  não recebe clique — quem recebe é o conteúdo dentro dela. A rede é
  `npm run cliques`: as 37 casas **e** as cartas da mão, em quatro tamanhos,
  medidas em quatro pontos cada.
- **`display` e `position` saem de UM lado só.** Estilo inline ganha de classe,
  e classes em conflito na mesma lista são decididas pela ordem da folha do
  Tailwind, não pela ordem que você escreveu. `BotaoFlutuante` escreve o
  `display` na classe, com base `flex` (nunca `inline-flex`).
- **Faixa que rola precisa de largura própria.** `overflow-x-auto` não rola
  enquanto o elemento se dimensiona pelo conteúdo — ele só transborda.
- **O nó tem que poder ser lido pelo navegador**: `data-casa`, `data-dono`,
  `data-classe`, `data-carta`, `data-realce`, `data-efeito`, `data-variante`,
  `data-corpo`, `data-detalhe`, `data-painel`, `data-verificacao`,
  `data-situacao`, `data-abandono`, `data-retomada-descarte`. Atributo novo
  de estado entra nessa lista.
- **Abandono no PvP NÃO usa heartbeat nem timeout automático do relógio alheio.**
  Heartbeat dobraria o custo do plano grátis; timeout automático diverge porque
  `pvpSync.ts` barra escrita fora de turno. O sinal usa uma escrita única no
  `pagehide` (`persisted === false`) + vigia local de inatividade (`RITMO.abandono*`),
  e quem encerra é o jogador (`encerrarPorAbandono`). Ao reconectar pós-F5,
  quem volta limpa `saiu: null` (`limparSaida`) para o aviso sumir no outro.
- **Retomada pós-F5 no PvP adota o estado remoto UMA única vez no arranque**
  (`retomarEstadoPvpRemoto`), sem afrouxar `shouldAcceptRemoteState`. `lobbyId`,
  `lobbyCode`, `myRole` e `isPvP` entram no `persist`, mas `currentView` fica
  FORA: a verificação única (`obterSala` + `retomadaDePvp.ts`) decide se volta
  ao tabuleiro, ao acordo ou ao menu. A metade secreta do host vai para
  `hexum-semente-<lobbyId>` até a partida começar.
- **`RedeDeSeguranca` (`ErrorBoundary`) não depende do store nem do Firebase**
  e apaga a chave exportada `CHAVE_DO_ESTADO_PERSISTIDO` do `gameStore.ts`,
  nunca um literal repetido.
- **Toda seleção precisa de saída.** Carta escolhida esconde a mão no celular,
  então o toque fora das casas larga a seleção, e carta sem nenhuma casa válida
  é largada depois da recusa — a recusa continua sendo dita (§3.5).
- **O MEIO DO HUD É UMA COLUNA DE GRADE**, não o que sobra de uma fila:
  `minmax(0,1fr) auto minmax(0,1fr)`. E coluna estreita só centra se o
  conteúdo couber — o que não cabe transborda e pinta por cima do vizinho,
  sem erro nenhum. No celular o painel do jogador encolhe (a medalha some, a
  mana vira número) justamente para caber.
- **A MÃO É UM LEQUE quando não cabe.** A CAIXA da carta encolhe (`min-w`
  libera o piso de `min-width:auto`) e a carta, de largura fixa, passa por
  cima da vizinha; a ÚLTIMA não encolhe. Rolar escondia: carta que não se vê
  não se considera. `npm run cliques` cobra 44 px de alvo exposto por carta.
- **O PAINEL DE DETALHE NÃO PISCA, E O INIMIGO NÃO ENTRA NELE POR AÇÃO.**
  Toda ação limpa `selectedHex`/`selectedCard`, então um painel que lê só
  isso apaga na hora em que a pessoa quer ver o que mudou — e o vazio lê como
  "o clique não pegou", então ela clica de novo e aí sim acende a carta do
  ADVERSÁRIO. A memória é `ultimoDetalhe` (vista pura, fora do `GameState` e
  do `persist`), e ela guarda REFERÊNCIA, nunca cópia: vida e estado se
  releem de `boardUnits` e o morto cai fora sozinho. As ações limpam com
  `set` direto e por isso sobrevivem; os SETTERS limpam a memória, e é assim
  que o ✕ e o Escape continuam sendo a saída (§4, "toda seleção precisa de
  saída").
- **COLUNA LATERAL SÓ ONDE CABE COLUNA.** O corte do detalhe é 1024 (`lg`),
  não 768 (`md`): a 780 de largura a carta de 232×296 pousava sobre duas
  casas e `elementFromPoint` devolvia o painel nas duas. Com o painel indo e
  vindo isso passava batido; parado na tela, mata as casas de vez. Abaixo de
  1024 o detalhe é a barra do rodapé, que mora na faixa da mão. Medido: 0
  casas cobertas a 1024/1120/1280, 0 clique comido pela barra a 390/780/1010.
- **NO CELULAR NADA DE JOGO MORA NO MEIO DA TELA**, porque lá está o
  tabuleiro. O detalhe da carta nasce RECOLHIDO numa barra na faixa que a mão
  desocupa — e ela está livre, garantido, porque o `App` esconde a mão
  sempre que há casa ou carta escolhida, que é exatamente quando o detalhe
  tem o que mostrar. Painel no meio não só tapa: `elementFromPoint` devolvia
  ele nas três casas de destino do Rei, ou seja, comia o clique.
- **QUEM ROLA NÃO CENTRA.** `overflow-y-auto` com `flex-col justify-center`
  manda para CIMA o que não cabe, e o topo fica inalcançável — não há como
  rolar para antes do início. O padrão é `min-h-full` no filho de quem rola.
  E quem rola não pode ter irmão `absolute bottom-*` por cima: o copyright do
  menu entra no FLUXO no celular, e só no desktop é fixo.

---

## 5. Fonte da verdade

O código é a especificação. Os documentos foram alinhados a ele nesta auditoria:

- **Stats de unidade:** `UNIT_STATS` em `shared/src/cardLibrary.ts`.
- **Tamanho do tabuleiro:** `BOARD_RADIUS` em `shared/src/hexMath.ts` (3).
- **Tempo de partida:** `MATCH_TIME_MS` em `shared/src/gameEngine.ts` (5 min por jogador).
- **Regras e cartas:** [`GDD_Mecanicas.md`](./GDD_Mecanicas.md).
- **Arquitetura:** [`TDD_Arquitetura.md`](./TDD_Arquitetura.md).
- **O que falta:** [`Plano_Implementacao.md`](./Plano_Implementacao.md).
- **O que falta para LANÇAR:** [`Plano_Lancamento.md`](./Plano_Lancamento.md)
  — as quatro tarefas que um desconhecido encontra na primeira partida
  (adversário que some, atualizar a página, tela branca, o `index.html` de sete
  linhas), cada uma com o arquivo, a linha e o porquê. Autossuficiente de
  propósito: foi escrito para ser executado por quem chega sem contexto.
- **Como pôr o PvP no ar:** [`PvP.md`](./PvP.md) — o passo a passo operacional
  (projeto no Firebase, login anônimo, publicar as regras, variáveis no deploy)
  e a tabela sintoma → causa → onde consertar.
- **Progressão single-player:** [`Progressao_SinglePlayer.md`](./Progressao_SinglePlayer.md).
- **Mecânicas e a IA:** [`Mecanicas_e_IA.md`](./Mecanicas_e_IA.md).
- **Identidade visual:** [`Design_Visual.md`](./Design_Visual.md).
- **Por que cada armadilha da §4 existe:** [`Armadilhas.md`](./Armadilhas.md)
  — o caso de origem de cada regra: o que quebrou, como apareceu, o que foi medido.
- **O que já foi corrigido e medido:** [`Auditoria.md`](./Auditoria.md) — registro
  histórico, com as tabelas de auto-jogo.

---

## 6. O que a auditoria encontrou e corrigiu

Está em [`Auditoria.md`](./Auditoria.md): cada defeito encontrado na auditoria
e nas fases seguintes, com a correção e o teste que o tranca, mais as tabelas
de medição em auto-jogo e o que elas desmentiram. É registro histórico — serve
para não regredir e para não repetir medição já feita, não para ser lido antes
de cada tarefa.

---

## 7. Dívidas em aberto (conhecidas e deliberadas)

1. **Sem servidor autoritativo.** O cliente resolve a própria jogada e publica o
   `GameState`. As regras do Firestore (agora testadas, ver abaixo) e a validação
   de snapshot reduzem a superfície, mas **o adversário ainda enxerga sua mão e
   seu baralho**: o estado mora num documento único e o Firestore autoriza por
   documento, não por campo. Só um servidor resolve — e é o mesmo trabalho que
   torna o ranking confiável.

   **Já preparado para essa migração** (não depende do plano Blaze):
   - `redactStateFor(state, viewerId)` devolve a visão pública do estado — mão e
     baralho do adversário viram `HIDDEN_CARD`, preservando só as contagens.
   - `npm run build --workspace shared` emite CommonJS em `shared/dist`,
     consumível direto por Node/Cloud Functions (verificado rodando o motor fora
     do navegador).
   - As regras de segurança têm suíte própria no emulador.
   - O motor é SEMEÁVEL (`comSemente` / `createInitialState(recipes, semente)`),
     e o sorteio da partida já saiu das mãos do host: commit-reveal em
     `sementeDaPartida.ts`, com o passo lido do documento da sala. É o
     pré-requisito de qualquer verificação de jogada — sem semente comum, dois
     clientes divergem num proc sem ninguém ter trapaceado.

   O que falta é o projeto `functions/` em si: uma callable `playAction` que
   carrega o estado, valida o turno, roda o redutor de `shared/` e grava o
   documento público + um documento privado por jogador. Isso exige **plano
   Blaze** (pós-pago; a cota gratuita cobre o uso de um jogo desse porte).
2. ~~**Assets pesados.**~~ **RESOLVIDA (Fase 7.8).** `muralha_gelo.png`
   (6,4 MB), as oito artes de unidade (~3 MB) e `background.jpg` já tinham
   virado glifo e fundo vetoriais na 7.0; `hexum.png` (8,9 MB), o logo do
   menu, virou lockup vetorial na 7.8. **`client/src/assets/` não tem mais
   nenhum raster** — e `art/arte.test.tsx` cobra zero, não "menos". `dist/`:
   19 MB → 9,6 MB → **0,98 MB**.

   O que sobra no `dist/` não é arte: 351 kB são o Firebase, e ele vem no
   carregamento inicial (`modulepreload` no `index.html`) mesmo para quem só
   vai jogar offline contra a IA. Carregá-lo sob demanda é o maior ganho de
   peso que ainda existe, e é trabalho de arquitetura, não de identidade
   visual.
3. **Efeitos probabilísticos quase invisíveis.** `checkEffectTrigger` devolve
   `(1 + roundsInField) / 100` — 1% no turno de invocação. É a chance de Atordoar
   do Cavaleiro e do Arqueiro, de Empurrar do Lanceiro, do Escudo Sagrado e da
   Conversão do Clérigo. A "Chamado da Fé", habilidade-assinatura do Clérigo,
   falha ~97% das vezes e consome a ação. Números de balanceamento foram mantidos
   como estão por decisão do dono do projeto.
4. **O caminho de rede do PvP só foi testado contra o EMULADOR.** Antes não
   tinha sido testado de jeito nenhum, e isso custou caro: o PvP estava quebrado
   desde sempre — todo `updateDoc` era recusado por um `undefined` em
   `gameState.winner`, e nenhuma jogada chegava ao adversário. `npm run pvp`
   fechou esse vão: dois navegadores, dois logins anônimos, sala criada, código
   ditado, acordo de semente, jogada de ida, turno passado, jogada de volta, e
   os dois tabuleiros conferidos. O que **continua** sem verificação é o
   serviço de produção: latência de verdade, reconexão, aba que dorme, e
   `onSnapshot` coalescendo escritas sob rede ruim — o emulador é local e rápido
   demais para provocar isso.

5. **A derrota por baralho vazio é inerentemente assimétrica.** Com baralhos
   iguais e compra alternada, quem compra primeiro esgota primeiro e perde — e
   alguém tem que comprar primeiro. Não existe arranjo simétrico: antes do
   `beginTurnFor` o p2 perdia esse relógio (p1 vencia 74,8% em 3000 partidas
   aleatórias), depois dele o p1 passou a perder (23,5%). No regime competitivo
   quase não dispara (3 em 200 partidas), mas em ranqueado arrastar a partida é
   estratégia válida e vira exploit. Exige **mudança de regra**, não de ordem:
   desempate por posição (HP de rei, depois material), dano por fadiga, ou
   empate. Em discussão também um **relógio tipo xadrez** (3/5/10 min por
   jogador), que substituiria o baralho como garantia de término de forma
   simétrica — ninguém zera por ter sido sorteado primeiro — e mataria o
   stalling de graça; o custo é inviabilizar partida assíncrona.

   **O relógio de xadrez foi implementado** (5 min por jogador, derrota por
   `timeout`) — mata o stalling e garante término simétrico. A derrota por
   baralho vazio **foi mantida de propósito**, por decisão do dono do projeto: a
   assimetria segue aberta, mas agora quase não decide partida, porque o relógio
   estoura antes em jogo arrastado. O que o relógio **não** resolve é PvP: cada
   cliente conta o próprio tempo e publica, então um cliente adulterado mente
   sobre o relógio como já mente sobre o resto do estado. A correção é a mesma
   da dívida 1 — ou, sem servidor, derivar o tempo de `serverTimestamp()` do
   Firestore, que não exige plano Blaze.
6. **Vantagem residual de ~57% para quem joga primeiro** (quem joga em segundo
   vence 43,0%, IC95 36,1–49,9). É a mesma ordem das brancas no xadrez e se
   resolve do mesmo jeito: alternar quem começa, série de 2 partidas.
7. **O limite de mão passou a morder cedo.** Com os dois jogadores comprando
   desde o próprio turno 1, a mão chega a 5 no segundo turno — primeiro descarte
   forçado no turno 5, contra nenhum em nove partidas antes. Falta decidir se o
   limite sobe para 6 ou 7, e isso se mede (vitória com 5 contra 6 contra 7).
8. **Dívidas técnicas da IA**, nenhuma exigindo reescrita:
   - ~~Ids de unidade invocada usam `Math.random`.~~ **Resolvido:** `nextUnitId`
     tira o id de um contador que mora no estado (`unitSeq`), então a mesma
     invocação a partir do mesmo estado dá o mesmo id e a tabela de transposição
     reaproveita o ramo. Medido junto com o filtro de borda: custo por jogada
     caiu ~20%, força não mudou (ver a tabela de medições na §6).
   - ~~A busca enxerga a mão e o baralho do adversário.~~ **Resolvido:**
     `getBestAction` planeja sobre `redactStateFor(state, playerId)`. A opção
     `omniscient` existe só para medir e nunca é ligada em produção. Carta
     oculta vale `EXPECTED_CARD_COST` na eval (a média do baralho, que é
     receita pública) — valê-la zero faria a IA se achar à frente em toda
     posição e quebraria a soma-zero. Medido: espiar valia pouco (ver §6).
     A ORDEM do próprio baralho também some: `shuffleOwnDeck` reembaralha a
     visão que a busca tem do deck dela. A receita é pública, a ordem não — e
     com a ordem real no estado ela sabia o que ia comprar no fim do turno.
     O embaralhamento fica na RAIZ da busca, fora do `withoutChance()`: lá
     dentro `rng()` é constante e o Fisher-Yates vira identidade.
   - Fator de ramificação ~7× por ply quando alfa-beta bem ordenada deveria dar
     ~4×. Pode haver mais um ply de graça em killer moves e heurística de
     história.

   **MCTS está descartado**: avaliar posição aqui é fácil (material e HP dizem
   quase tudo), e trocar um eval bom por milhares de jogadas aleatórias
   desperdiça a melhor informação disponível. Se um dia precisar de reescrita, o
   candidato é busca em nível de turno — beam search dentro do turno, alfa-beta
   sobre turnos.
