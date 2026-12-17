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

`npm run marca` regrava `client/public/favicon.svg` a partir da geometria da
marca (`client/src/art/marcaCaminhos.ts`), pelo mesmo pipeline do app — favicon
é arquivo solto que não pode importar componente, e sem isto a marca passa a
existir em dois lugares. `-- --olho` escreve também a folha da marca (tamanhos,
silhueta, lockup) e `-- --loja` rasteriza os ícones de loja em `client/arte/`,
que está fora do git. `art/marca.test.ts` falha se o SVG versionado divergir.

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
  testUtils.ts             fábricas de estado/unidade para os testes
                           (`redactStateFor` vive em gameEngine.ts)

tests/
  firestoreRules.test.ts   regras de segurança contra o emulador

client/src/
  art/tokens.ts            paleta, o corte de 30°, a grade, tipografia, espaço,
                           elevação e os dois TEMAS — FONTE ÚNICA da aparência
  art/tema.ts              aplica o tema no <html>; `varTema` leva a reserva junto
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
  ui/Carta.tsx             a carta: um componente, três tamanhos, três telas
  ui/Painel.tsx            a superfície cortada a 30°. Duas camadas: a aresta
                           é desenho, porque clip-path come o `border`
  ui/Botao.tsx             latao | neutro | fantasma — e só UM latão por tela
  ui/Abas.tsx              a barra segmentada (dificuldade, lobby, login)
  ui/Campo.tsx             o input, com aro de foco por boxShadow
  ui/BotaoFlutuante.tsx    FAB do celular e barra do desktop
  ui/Tipografia.tsx        Titulo e Rotulo — ONDE a Cinzel pode aparecer
  ui/Girando.tsx           "carregando", em hexágono e não em círculo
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
  hooks/useBot.ts          gatilho do turno da IA
  hooks/useMultiplayer.ts  sincronização PvP
  hooks/pvpSync.ts         regra pura de aceitação de snapshot remoto
  hooks/useAuth.ts         convidado (anônimo) ou Firebase, via VITE_AUTH_MODE
  firebase/*               config, auth, firestore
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

- **A unidade da busca da IA é a AÇÃO, não o turno.** Um jogador encadeia várias
  ações e só `END_TURN` passa a vez, então a negação do negamax em
  `aiEngine.search()` é **condicional** (`next.currentTurnPlayerId === me`).
  Negar sempre inverte o sinal no meio do turno do próprio jogador — inclusive o
  da vitória.
- **`evaluateState` precisa continuar soma-zero.** Qualquer termo novo tem que ser
  calculado para os dois lados dentro de `calculateSideValue`. Há teste para isso.
- **Animação é APRESENTAÇÃO: não escreve estado de jogo.** Os agendadores de
  `store/animationActions.ts` só ligam e desligam efeito visual. Quem aplica o
  resultado é o wrapper, na hora, antes de a animação começar. Nada dentro de um
  `setTimeout` de animação pode tocar `boardUnits`, `players`, `currentPhase` ou
  `winner` — ver a separação simulação/apresentação mais abaixo.
- **Sandbox relaxa regras montando um estado temporário** nos wrappers
  (`combatActions`), não no motor. O motor só conhece a flag `sandboxMode`.
- **`END_PHASE` é o turno PARADO no limite de mão**, não um "fim de turno".
  `endTurn` devolve o estado sem passar a vez e só `discardCard` retoma a
  transição. Quem adicionar fluxo de turno precisa tratar essa fase: chamar
  `endTurn` de novo nela é no-op de propósito (senão os DoTs reaplicariam).
- **Ordenação de jogadas é CORRETUDE, não velocidade.** `search` corta a lista em
  `INNER_BREADTH` **depois** de ordenar por `scoreAction`. Jogada mal ordenada não
  é avaliada por último — é descartada, e a busca nunca a considera. Com ~18
  opções e corte em 12, seis somem. Era exatamente o bug: `MOVE` devolvia 1000
  fixo para todo movimento, e o corte escolhia por ordem de geração.
- **Nunca use `Math.random()` dentro de um redutor.** Use `rng()` de
  `shared/src/rng.ts`. `simulateAction` chama os redutores de verdade, então
  sorteio direto faz a MESMA ação avaliar diferente a cada simulação, e a tabela
  de transposição passa a guardar notas de desfechos distintos sob a mesma chave.
  A busca roda dentro de `withoutChance()`.
- **Todo turno passa por `beginTurnFor`**, inclusive o primeiro do p1 (chamado em
  `createInitialState`). Quem adicionar etapa de início de turno põe ali, não em
  `advanceToNextPlayer` — foi essa separação que deu ao p2 um degrau de mana e
  uma carta de vantagem pela partida inteira.
- **SEPARAÇÃO SIMULAÇÃO / APRESENTAÇÃO.** Quando um wrapper (`attemptAttack`,
  `attemptMove`, `attemptPlayCard`) volta, o estado de jogo JÁ É FINAL: dano,
  morte, mana, mão e fim de partida estão aplicados. A animação que vem depois é
  desenho, e pode ser cortada, atrasada ou cancelada sem perder nada.
  O morto continua na tela por `dyingUnits`, estado de **vista**: o motor já o
  tirou do tabuleiro e só o desenho (`board/HexGrid.tsx`, via
  `board/dyingLayer.ts`) o segura até a animação acabar. O caminho de **clique**
  (`board/HexMap.tsx`) não consulta `dyingUnits` de propósito — corpo não se
  seleciona nem se ataca. Enquanto o corpo está na casa, o realce dela fica
  apagado (`ehCorpo`): para o motor a casa já está livre e o clique vale, mas
  acender por baixo de um cadáver parece bug. `dyingUnits` não entra no
  `GameState`, nem no `partialize` do `persist`.
  Era o contrário antes, e foi o bug mais caro do projeto: o wrapper guardava o
  estado final num `setTimeout` e a animação o escrevia lá na frente. Enquanto a
  janela estava aberta o tabuleiro mentia, e qualquer ação nova cancelava a
  escrita pelo `actionSeq++` — o golpe simplesmente não acontecia, com a ação do
  atacante já gasta. Era assim que TODO ataque da IA sumia: `runAiTurn` lia
  "ação sem efeito" e encerrava o turno. Trancado em
  `client/src/store/presentation.test.ts` (9 testes; todos falham no código
  antigo).
  `isResolving` e `settleAnimations` sobreviveram como **ritmo**, não correção:
  travam o clique humano e serializam o turno da IA para as animações serem
  vistas uma a uma (daí os 12–16s de turno da IA). Encurtar isso hoje é decisão
  de apresentação, e não arrisca mais nenhuma regra.
- **Medição no motor NÃO cobre o caminho do cliente.** `simulateAction` chama os
  redutores direto e pula os wrappers, as animações e o `actionGuard`. Foi por
  isso que a IA mediu 67,5% em auto-jogo enquanto, na partida de verdade, não
  conseguia dar um golpe. Ganho de IA só vale medido com `runAiTurn`
  (`client/src/store/aiTurn.test.ts`) ou no navegador.
- **O relógio é de XADREZ, não cronômetro de turno.** `consumeTime` (motor) só
  desconta de `currentTurnPlayerId`, o orçamento é da partida inteira
  (`MATCH_TIME_MS`, 5 min) e zerar é derrota (`winReason: 'timeout'`) — a quarta,
  ao lado de rei, baralho e desistência. O cliente **mede delta de `Date.now()`**,
  não conta ticks: a busca da IA bloqueia a thread por centenas de ms e aba em
  segundo plano é throttled, então contar `setInterval` perderia tempo. O relógio
  para durante animação (`isResolving`) — ninguém paga pelo tempo de tela — e em
  PvP cada cliente só conta o próprio tempo, pois o do adversário chega pelos
  snapshots que ele publica.
- **Cada classe à distância tem a SUA trajetória, e isso é de propósito.**
  `checkTrajectory` recebe `blockers`: `'tudo'` (**Lanceiro** — golpe de haste,
  qualquer unidade detém) e `'estruturas'` (**Arqueiro** — flecha em arco, passa
  por cima de tropa, só a Muralha detém). O **Alquimista não chama
  `checkTrajectory`**: o Cataclismo cai do céu, nada o detém, só o alcance
  limita. A auditoria tinha posto linha de visão total nos três por suposição e
  documentado isso no GDD depois — o dono do projeto corrigiu Arqueiro e
  Alquimista. O helper de UI (`getValidAttackTargets`) delega a
  `behavior.validateAttack`, então os dois lados andam juntos sem risco de
  divergir.
- **Efeito passivo de artefato é DADO, declarado na carta.** `passives` em
  `shared/src/cardPool.ts` (`{ mods: { attackRange: 1 } }`,
  `{ flags: { ignoresBlockedPath: true } }`, com `classes` opcional para limitar
  a classe), e quem lê é `artifactMods` / `artifactHas`
  (`shared/src/artifactEffects.ts`). Motor, helper de UI e IA chamam as mesmas
  duas funções — **não volte a cravar `includes('art_…')`**: era isso que fazia
  o mesmo artefato existir em dois lugares (o Anel do Arquimago, em cinco) e é
  a forma exata do bug que a §3.2 existe para impedir. Artefato novo não precisa
  de linha de motor: há teste que registra um em tempo de execução e cobra o
  efeito.
- **A SUPERFÍCIE É CLARA e o TEMA é troca de token, não segundo código.**
  O padrão é o tabuleiro claro sobre mesa escura (`TEMA_PADRAO = 'claro'` em
  `art/tokens.ts`): a parte clara é o TABULEIRO, e o fundo escurece justamente
  para ele ter onde aparecer — a primeira versão pôs os dois em pedra clara e o
  tabuleiro sumiu dentro do fundo. Nenhum componente pergunta "estou no
  escuro?": todos leem `varTema(...)`, que devolve `var(--tema-x, reserva)`,
  e `aplicarTema()` escreve as variáveis no `<html>` antes do primeiro render,
  como `aplicarModoDeAnimacao` faz com a animação. Verificado no navegador:
  trocar as variáveis vira o tabuleiro inteiro sem recarregar.
  O corte de 30° também tem uma fonte só — `pontosHexagonoChanfrado` para o
  SVG, `corteCss` para o CSS, e as duas pernas do `.cortado` são escritas por
  `aplicarTema` a partir de `CORTE_TAN`. Não crave um `clip-path` à mão.
  O chanfro do TILE é menor que o de painel (`CHANFRO_TILE`): no tabuleiro o
  corte vira vão entre casas, e largo demais o tabuleiro deixa de ler como
  trama hexagonal.
- **SINAL É FORMA, NÃO COR — e o estado é da PEÇA, não da casa.**
  O tabuleiro tinha nove cores de sinal, e as duas principais eram verde
  ("pode mover") e vermelho ("pode atacar") — o par que o daltonismo mais
  comum apaga. Pior: o vermelho de alvo era o MESMO vermelho do p2. Hoje
  (`client/src/art/sinal.ts`): seleção = aro de latão com o corte aberto;
  movimento = ponto central + aresta, ACROMÁTICOS; invocação = tracejado;
  alvo = quatro traços de mira nos chanfros, na cor do DONO do alvo. Realce
  novo precisa de uma FORMA própria, e tem que sobreviver a `grayscale(1)`.
  Estado (veneno, escudo, enjoo…) desenha no anel da peça, com glifo próprio
  em `art/BuffGlyph.tsx` — nunca volte a pintar a casa para dizer o que a
  peça tem. E o `HexGrid` desenha em DUAS camadas, as 37 faces e depois todo
  o sinal: junto por casa, o realce de uma some atrás do tile da seguinte.
- **A APARÊNCIA SAI DOS TOKENS, e a arte é vetor.** `client/src/art/tokens.ts`
  é a fonte única de cor, do chanfro de 30° e da grade; `art/UnitGlyph.tsx` é o
  único lugar onde existe desenho de unidade. Não crave cor num componente e não
  volte a pôr PNG de unidade: eram 3 MB de arte raster, dois pares de cor de
  jogador rodando juntos (ciano/rosa no sprite, verde/roxo no `--p1-hex`) e nove
  cores de sinal no tabuleiro. O glifo pinta por `currentColor` — é o que faz a
  MESMA peça servir ao p1 e ao p2 sem segunda arte, e há teste que falha se
  alguém cravar cor. Trocar a arte de uma classe é trocar o caminho em
  `UnitGlyph.tsx` e mais nada. Ver `Design_Visual.md`.
- **O TEMPO SAI DE `art/motion.ts`, E O ORÇAMENTO É COBRADO.** É para a
  duração o que `tokens.ts` é para a cor: enquanto cada efeito escolhia a sua,
  o jogo tinha dezoito ritmos — a Investida levava 1,6s e o ataque simples
  0,7s, sem decisão de ninguém. Efeito novo lê `DURACAO` e `SUAVIZACAO`, e
  tem que responder à pergunta do orçamento (`Design_Visual.md` §9): **o que
  eu informo que o estado final não informa?** Quase nenhum dos dezessete
  efeitos antigos respondia. Os tetos (ataque ≤ 250ms, morte ≤ 400ms, feitiço
  ≤ 600ms) estão em `ORCAMENTO` e são cobrados por `art/motion.test.ts`, que
  também exige que as compostas sejam a soma das partes — é o que impede um
  efeito de crescer "só mais 100ms". A animação ficou DESLIGADA a 7.6 inteira
  e foi religada na 7.7 (`ANIMACOES_LIGADAS = true`), depois de os efeitos
  existirem; desligar nunca arriscou regra nenhuma, porque animação é
  apresentação (ver a separação simulação/apresentação acima), e o caminho
  desligado continua coberto por `art/semAnimacao.test.tsx`, que mocka o
  módulo em `false`. Medido com tudo religado: turno da IA de 4,0 a 8,8s de
  parede, contra 12–16s da coreografia antiga.
- **ANIMAÇÃO DE 120ms NÃO SE OLHA EM PRINT — SE OLHA EM QUADRO CONGELADO.**
  `page.screenshot` demora mais do que o golpe dura, e a folha de contato
  (`npm run arte`) mede desenho PARADO. O que funciona é serializar o SVG do
  tabuleiro no meio da animação (o framer-motion escreve estilo inline, então
  o quadro serializado guarda o instante) e montar a tira por milissegundo
  depois. Foi só assim que apareceram: o anel de baque nascendo DENTRO da
  medalha da peça; a flecha com tamanho de poeira; e o corpo que não caía —
  `quedaDeCorpo` existia e ninguém a usava, e quando passou a ser usada o
  framer-motion escrevia `opacity="0"` como ATRIBUTO no SVG em vez de animar,
  porque `initial` só vale na MONTAGEM e aquele grupo já estava montado desde
  que a peça era viva (hoje ele remonta por `key`). Por isso `data-efeito`,
  `data-variante` e `data-corpo` existem no nó, ao lado de `data-casa`,
  `data-dono` e `data-realce`: o navegador é o árbitro, e precisa poder dizer
  o que apareceu na tela e quando.
- **O EFEITO É UM CAMPO SÓ, E QUEM ESCOLHE É DADO.** O store tinha QUINZE
  campos `active*`, cada um enumerado em cinco lugares — e um desses lugares
  era uma **lista de limpeza escrita à mão** com nove dos quinze: esquecer um
  ali deixa o efeito preso na tela para sempre, sem erro de tipo e sem erro de
  execução. Cinco dos quinze desenhavam o MESMO `Conjuracao variante="bencao"`.
  A escolha por classe era uma cadeia de oito `if (unitClass === …)` escrita
  DUAS vezes, idêntica — uma para a jogada local e outra em `triggerRemoteVfx`,
  que repete a jogada do adversário no PvP —, e a de feitiço também, uma delas
  com **nomes de campo do store em texto** (`'spl_aurarunica':
  'activeAuraRunica'`), onde errar uma letra não dava erro nenhum: o feitiço só
  não desenhava. Hoje: `efeitoAtivo` (um campo), `EFEITO_DE_ATAQUE` e
  `EFEITO_DE_CARTA` em `art/efeitoMap.ts`, ao lado de `glyphMap` e
  `cardGlyphMap` — a mesma forma do `passives` dos artefatos (§4) e do
  `cartaDados.ts` das cartas. **Efeito novo é linha de mapa, não campo de
  store**, e os dois caminhos mudam juntos porque leem o mesmo dado. Há teste
  que cobra o PvP desenhando pelo mesmo mapa, e que TRAVA o número de cartas
  que dividem o mesmo desenho — hoje cinco em `bencao`, e Rei/Clérigo/Estrutura
  em `lamina`: repetir mais passa a exigir decisão.
- **PRAZO CRAVADO EM `setTimeout` REPROVA.** `DURACAO` é animação e tem teto
  cobrado; `RITMO` é espera que NÃO é animação (auto-pass, gatilho da IA, saída
  de sala, tela de fim) e fica fora do orçamento de propósito. Entre os dois não
  sobra número solto, e há varredura em `art/motion.test.ts` que falha se um
  `setTimeout` do app receber literal — ela conta parêntese em vez de casar
  regex, porque a primeira versão acusou seis prazos e três eram invenção dela.
  Eram dez literais `800`/`1000` no caminho dos feitiços: o tabuleiro ficava
  travado por quase o dobro do tempo que o desenho durava. Para olhar efeito de
  120ms no jogo existe a lente `?lento=N` (§1), que multiplica `dur()` e nunca
  `DURACAO`.
- **`prefers-reduced-motion` TEM DUAS METADES.** A regra do `index.css` zera
  `animation` e `transition`, que é só o que o CSS controla — e nenhum dos
  efeitos novos é CSS. A outra metade é `MotionConfig reducedMotion="user"`
  em `main.tsx`, porque o framer-motion anima estilo inline por JS e passa por
  baixo de qualquer media query. Há teste que cobra essa fiação; quem puser
  movimento novo fora do framer-motion fecha a metade que faltar.
- **DETALHE INTERNO DO GLIFO É BURACO, NÃO MANCHA ESCURA.** Até a 7.4 as
  frestas do elmo, o vão do capuz e as juntas da muralha eram `fill="#000"`
  com opacidade POR CIMA, e a regra do `Design_Visual.md` abria exceção para
  isso. A folha de contato (`npm run arte`) matou a exceção no primeiro
  render: mancha por cima só existe enquanto houver cor, e no teste de
  silhueta — e para quem não enxerga matiz, e para quem imprime — o elmo
  virava uma pá chapada, o capuz um pentágono e a muralha uma caixa. Hoje o
  vazio é `fillRule="evenodd"` no próprio caminho: sobrevive à silhueta e
  ainda deixa o esmalte do dono aparecer por dentro do glifo. Nenhum arquivo
  de `art/` nomeia cor nenhuma, preto incluído — há varredura de fonte que
  falha, e ela ignora comentários de propósito (citar a doença não reprova a
  cura).
- **O DONO DA PEÇA TAMBÉM É FORMA.** `currentColor` faz a MESMA peça servir
  aos dois jogadores, e deixa um buraco: se a única diferença é o matiz do
  esmalte, tirada a cor as catorze peças são a mesma peça. O aro da medalha é
  **liso no p1 e entalhado no p2** (`art/aro.ts`), seis dentes nos ângulos do
  hexágono; a Muralha, que não tem medalha, ganha um **plinto** com os mesmos
  dentes. Só `aroEhEntalhado` pergunta quem é o dono — não volte a comparar
  `playerId === 'p2'` para decidir aparência, é a mesma forma do bug que a
  §3.2 existe para impedir. Dois ajustes que custaram medição: vãos entre
  dentes têm que ser ARCO (com reta o olho fecha em hexágono e o p2 vira peça
  de outro formato), e o dente precisa passar da aura borrada da peça (0,075
  era nítido na folha e invisível no jogo).
- **A FOLHA DE CONTATO É O OLHO, E O JOGO É O ÁRBITRO.** `npm run arte` monta
  todos os glifos a 96/32/20px, em esmalte dos dois lados e em silhueta, lendo
  os glifos do CÓDIGO (Vite `ssrLoadModule`, o mesmo pipeline do app). A parte
  que decide é a **fila de confusão**: todas as peças lado a lado, sem rótulo,
  em silhueta — na tabela o olho já sabe o que está vendo antes de olhar. Mas
  a folha não é a última palavra: ela e o tabuleiro medem coisas diferentes,
  e o aro passou por três valores porque o que era nítido numa era invisível
  no outro. Teste unitário aqui cobre FIAÇÃO (toda classe desenha, nada crava
  cor, nenhuma classe repete o caminho de outra); "está bom" é olho.
- **A MARCA SAI DE UM VETOR SÓ, E O FAVICON É GERADO.** O logo era
  `hexum.png`: 8,9 MB, mais pesado que todo o resto do `dist/` somado, e
  pintado no par de cor de jogador APOSENTADO (verde e roxo) — a porta de
  entrada contradizia o azul e o vermelho do tabuleiro. Hoje a geometria mora
  em `art/marcaCaminhos.ts` (campo = o hexágono chanfrado do TILE; coroa = o
  Rei, que é a condição de vitória; vazios por `fillRule="evenodd"`, buraco e
  não mancha, como os glifos desde a 7.4), `art/Logotipo.tsx` desenha, e
  `npm run marca` escreve `public/favicon.svg` dali. **Não desenhe o favicon à
  mão**: arquivo solto em `public/` não importa componente, então ou é gerado
  ou a marca existe em dois lugares — a §3.2 em forma de desenho. Há teste que
  compara o versionado com o que o código gera. Ícone de loja também sai daí
  (`-- --loja`), e NÃO é versionado: a 7.8 existiu para tirar raster do
  repositório. E a armadilha que só a tela pegou: `Logotipo` recebe `largura`
  OU classe de largura, nunca as duas — estilo inline ganha de classe, e um
  `largura="100%"` apagou os cinco pontos de corte do Tailwind de uma vez, com
  o lockup saindo maior no celular (358px) do que no desktop (300px).

- **A CARTA É UMA SÓ, E A LEITURA DO ID TAMBÉM.** `ui/Carta.tsx` desenha a
  carta na mão, no painel de detalhe e no construtor de baralho — três
  tamanhos de uma grade só (`Design_Visual.md` §6) — e `ui/cartaDados.ts` é
  quem traduz id de carta em nome, custo, regra e stats. Eram TRÊS leituras,
  cada uma com um pedaço: a do construtor indexava `UNIT_DESCRIPTIONS` por
  `unitId` quando o mapa é por CLASSE, e a descrição do herói vinha vazia
  desde que a tela existe — ninguém viu porque era a terceira cópia. É a §3.2
  em outra casa. Duas armadilhas dentro dela: `dadosDaUnidade` existe separada
  porque a peça da Muralha nasce com `cardId: 'spl_muralha'`, que é id de
  FEITIÇO, e resolver por prefixo mostraria "feitiço, custo 2, sem vida" para
  uma parede em campo; e o TIPO da carta se diz pelo CORTE e pela FAIXA, nunca
  por cor de fundo — unidade corta os quatro cantos, artefato só os de baixo,
  feitiço só os de cima, tudo saindo de `corteCss(perna, cantos)` nos tokens.
  Não volte a pôr fundo colorido por tipo: eram cinco, e os dois principais
  ainda usavam o par de cor de jogador ANTIGO (verde `#0b622f`, roxo
  `#602471`) contra o esmalte azul/vermelho do tabuleiro.
- **EMOJI É FONTE DE TERCEIRO.** ⚔ e ♥ eram literais, no tabuleiro e na carta;
  o de espadas cruzadas cai para um contorno fino em quase toda fonte de
  sistema e, ao lado do número, lê como um "x" solto, e o coração sai colorido
  numa fonte e preto em outra, furando o esmalte do dono. Hoje são
  `art/Marca.tsx`, pelo mesmo motivo de os glifos serem vetor: forma que
  obedece ao tema e sobrevive à silhueta. Vale para qualquer sinal de regra —
  emoji continua aceitável em texto de menu, não em dado de jogo.
- **A MOLDURA SAI DE CINCO PRIMITIVAS, E COR DE JOGADOR FALA DE JOGADOR.**
  `ui/Painel.tsx`, `ui/Botao.tsx`, `ui/Abas.tsx`, `ui/Campo.tsx` e
  `ui/BotaoFlutuante.tsx`. Tela nova monta sobre elas — não escreve
  `bg-slate-900/95 border border-white/10 rounded-2xl` de novo, que era o que
  catorze arquivos faziam, cada um com a sua cor e nenhum cortado em 30°. Duas
  regras dentro disso: a aresta é CAMADA e não `border` (o `clip-path` corta a
  borda do CSS fora junto com o canto, por isso `Painel` desenha duas camadas);
  e numa tela só UMA ação é a ação, então o latão não se repete. E a armadilha
  que custou mais: o HUD dizia que o p1 era VERDE (`#0b622f`) e o p2 ROXO
  (`#602471`) enquanto o tabuleiro pintava azul e vermelho — **dois pares de
  cor de jogador rodando ao mesmo tempo**, a mesma forma do bug da arte raster.
  O contrário também: a mana era AZUL (a cor do p1, inclusive para a mana do
  p2), o relógio era azul/vermelho, a vitória era esmeralda e a derrota roxa.
  Hoje: dono = esmalte, por `esmalteDe`; recurso, ação principal e urgência =
  latão; moldura e texto = as chaves `moldura*` do tema; e o escurecimento de
  diálogo = `VEU`, nos tokens. Vitória e derrota se distinguem por FORMA (o aro
  do selo inteiro ou rompido), não por matiz. Há varredura
  (`client/src/ui/superficie.test.ts`) que falha se um componente de `ui/`, de
  `animations/` ou o `App` nomear cor; a única isenção é o logotipo do Google,
  porque marca de terceiro se reproduz nas cores da marca. A mesma varredura
  lê o `index.css` DO DISCO para cobrar o `@keyframes` de combate: o `?raw` do
  Vite devolve string VAZIA para `.css`, então ali é `readFileSync` mesmo — e
  é por isso que existe `client/tsconfig.test.json`, o único lugar onde o tipo
  `node` entra, para o app continuar sendo só navegador.
- **A DISPLAY É CINZEL, E ELA NÃO SAI SOLTA.** Duas fontes, hospedadas no
  repositório (`client/src/assets/fontes/`, OFL 1.1): Inter para texto, Cinzel
  700 para display — e o `@import` do Google Fonts saiu, com ele o único erro
  de console do projeto. Cinzel é capitular romana: paga em caixa alta e
  grande, e CUSTA em qualquer outro lugar, porque a minúscula dela é versalete
  e o algarismo tem desenho de texto. Por isso ela só aparece por
  `ui/Tipografia.tsx` (`Titulo`, `Rotulo`), que já trazem a caixa alta e o
  rastreio. **Número e nome de carta não passam por ali** — o relógio do HUD em
  Cinzel é ilegível, e isso foi medido antes de escolher.
- **`art/Icone.tsx` É O QUARTO CONJUNTO, E NÃO É ARTE DE JOGO.** `UnitGlyph` é
  a peça, `CardGlyph` é a carta, `Marca` é ⚔ e ♥ (que são DADO DE REGRA), e
  `Icone` é navegação. Não use `Marca` nem `BuffGlyph` para decorar botão: o
  escudo de `BuffGlyph` é o Escudo Sagrado do motor, e repeti-lo num botão de
  "criar conta" é a mesma confusão que pintar a casa para dizer o que a peça
  tem. O conjunto nasceu porque o menu, o tutorial e os botões flutuantes
  vinham com ⚔️ 🛠️ 👥 🃏 📖 📩 ⏱️ ⌨️ 👑 💎 📜 — e a bandeira 🇧🇷/🇺🇸 tinha um
  problema a mais, porque **língua não é país**. Hoje se diz PT/EN.
- **PAINEL FIXO COME CLIQUE DO TABULEIRO, E NÃO DEIXA RASTRO.** A faixa da mão
  (`App.tsx`, camada 4) atravessa a tela de ponta a ponta, mas no desktop a mão
  fica encostada à direita (`md:justify-end`): a metade vazia da faixa estava com
  `pointer-events-auto` e ficava por cima das QUATRO casas da fileira de baixo —
  a fileira do Rei do p1. Sumiam, de uma vez, invocar ao lado do próprio Rei,
  selecionar o próprio Rei e atacar quem chegasse até lá. Sem recusa no log, sem
  erro no console, sem teste possível: o clique nunca chegava ao motor, e jsdom
  não faz layout. A regra: **faixa que atravessa a tela não recebe clique — quem
  recebe é o conteúdo dentro dela**, e o tabuleiro reserva a altura da mão
  (`md:pb-44` em `HexMap`), senão a carta cobre a casa de verdade em janela
  baixa. A rede é `npm run cliques` (`client/scripts/cliqueNoTabuleiro.mjs`):
  para cada uma das 37 casas, `elementFromPoint` no centro tem que devolver a
  própria casa, em quatro tamanhos de tela. Falha no código antigo (4 casas no
  desktop, 1 no laptop).
  **A MÃO entrou na mesma pergunta depois**, por relato de quem estava jogando
  no celular: o botão de ATALHOS cobria o meio da PRIMEIRA carta e a lupa dos
  botões flutuantes cobria o topo da ÚLTIMA — o toque não selecionava a carta,
  e nada no log dizia por quê. A carta é medida em QUATRO pontos, não só no
  centro: nos dois casos o centro passava e a borda não. As casas, as peças, as cartas e o REALCE têm
  `data-casa` / `data-dono` / `data-classe` / `data-carta` / `data-realce` no
  nó justamente para o navegador poder perguntar — é o árbitro (§4), então
  precisa conseguir ler o tabuleiro. Realce novo entra nessa lista.
- **A MESMA PROPRIEDADE EM DOIS LUGARES — E O CELULAR É ONDE ISSO APARECE.**
  Três defeitos de uma vez, todos da mesma forma, e nenhum deles dá erro de
  tipo, de lint ou de execução: (1) `BotaoFlutuante` escrevia
  `style={{ display: 'flex' }}`, e **estilo inline ganha de classe**, então o
  `hidden md:flex` de quem chamava era letra morta e o botão de ATALHOS — que é
  de TECLADO — aparecia no celular, em cima da primeira carta; (2)
  `CardDetailsUI` tinha `relative` E `fixed` na mesma lista de classes, vencia o
  `relative`, e aí `top-1/2 -translate-y-1/2` passava a contar da posição
  ESTÁTICA: o painel nascia metade fora da tela, por cima do HUD (medido, caixa
  em y = -132 de 263 de altura); (3) a coluna de botões flutuantes começava a
  100px do fundo e a carta tem 131px de altura. É a mesma armadilha que o
  `Logotipo` já tinha com `largura` e as classes de largura, e ela volta toda
  vez que duas fontes decidem a mesma coisa. Duas regras daqui: **`display` e
  `position` saem de UM lado só**, e `BotaoFlutuante` escreve o `display` na
  CLASSE, com base `flex` e não `inline-flex` — numa folha do Tailwind
  `.hidden` vem depois de `.flex` e antes de `.inline-flex`, então com
  `inline-flex` o `hidden` continuava perdendo. Quem garante isso de verdade
  não é a ordem da folha, é `npm run cliques`.
- **O CAVALO NÃO PULA.** `isLine` diz a DIREÇÃO, não licença para atravessar
  corpo. Até esta rodada o Cavaleiro era a única peça que passava por dentro de
  outra — no movimento de 2 e na Investida —, enquanto o Lanceiro, com a mesma
  linha reta e o mesmo alcance de Corcel, era barrado desde sempre. Hoje os três
  caminhos (redutor, helper de realce e investida) chamam `bloqueiaCaminho`, uma
  função só, e quem atravessa é quem carrega o Amuleto da Ilusão, pela flag da
  carta. Quem salta por cima é o Assassino, e isso está no GDD. Na Investida, a
  casa de chegada livre **não** autoriza o caminho: são duas checagens.
- **REALCE NÃO MENTE SOBRE MANA.** `getValidSpawnCoordinates` acendia as casas de
  invocação de carta que o jogador não podia pagar, e `playCard` recusava o
  clique depois. Mana é regra, então o helper obedece a ela — mesma forma do
  realce fora do tabuleiro e do caminho do Lanceiro (§3.2). A busca da IA já
  filtrava por custo antes de chamar, então para ela nada mudou.
- **`Mago` é apelido de `Alquimista`** — mesmo `UnitBehavior`, e `getUnitCard`
  mapeia os dois para `unit_alquimista`. Não existe unidade `Mago` invocável.

---

## 5. Fonte da verdade

O código é a especificação. Os documentos foram alinhados a ele nesta auditoria:

- **Stats de unidade:** `UNIT_STATS` em `shared/src/cardLibrary.ts`.
- **Tamanho do tabuleiro:** `BOARD_RADIUS` em `shared/src/hexMath.ts` (3).
- **Tempo de partida:** `MATCH_TIME_MS` em `shared/src/gameEngine.ts` (5 min por jogador).
- **Regras e cartas:** [`GDD_Mecanicas.md`](./GDD_Mecanicas.md).
- **Arquitetura:** [`TDD_Arquitetura.md`](./TDD_Arquitetura.md).
- **O que falta:** [`Plano_Implementacao.md`](./Plano_Implementacao.md).
- **Progressão single-player:** [`Progressao_SinglePlayer.md`](./Progressao_SinglePlayer.md).
- **Mecânicas e a IA:** [`Mecanicas_e_IA.md`](./Mecanicas_e_IA.md).
- **Identidade visual:** [`Design_Visual.md`](./Design_Visual.md).

---

## 6. O que a auditoria encontrou e corrigiu

Registro do que estava quebrado, para não regredir. Cada item tem teste.

### Motor (`shared/`)

| Problema | Correção |
| --- | --- |
| `cloneGameState` não copiava `language`, então dentro de todo reducer ele era `undefined` — os ~40 textos PT do log de combate eram código morto | o clone copia o campo |
| `hasAnyValidAction` chamava `getUnitCard(cardId) \|\| …`, que **lança** para `art_*`/`spl_*`; o bloco rodava quase todo turno e matava o auto-pass | `tryGetUnitCard` + remoção do bloco de sacrifício, que além disso supunha que `offerCard` dava mana no mesmo turno |
| `playCard` era o único reducer sem checagem de turno | valida `currentTurnPlayerId` |
| Rei morto pelo próprio meteoro dava a vitória a quem conjurou | `cleanupDeaths`, que sempre premia o adversário do Rei que caiu |
| `heal()` não validava dono, classe, turno nem enjoo — um Clérigo do p2 curava unidade do p1 no turno do p1 | validação completa |
| Provocar existia só no helper de UI; `attack()` ignorava | `assertTauntRespected` no motor |
| Coroa do Regente calculava raio 2, mas o ataque checava `dist === 1` | usa o raio de `getFearStatus` |
| Arqueiro e Alquimista atiravam através de paredes e unidades | passaram a exigir linha de visão, como o Lanceiro — **revertido em parte depois**: ver a armadilha da trajetória na §4 |
| Adagas Envenenadas furavam até `invulnerable` | furam Escudo (dano real, por design), não Invulnerabilidade |
| `isValidMovePosition` divergia de `validateMove`: o Corcel sumia dos realces de Rei e Lanceiro | ambos por `maxMoveDistFor` |
| Artefatos empilhavam sem limite (3× Lâmina = +6 de ataque) | sem repetição, máx. `MAX_ARTIFACTS_PER_UNIT` |
| `sort(() => 0.5 - Math.random())` e ids de 5 caracteres | Fisher-Yates e ids por contador |
| Log do medo acumulava entre turnos | `combatLogs` limpo antes da checagem |
| Partida podia não terminar: `drawCard` era no-op com baralho vazio | **derrota por baralho vazio**; `winReason` (`king` / `deckout` / `surrender`) explica o fim na tela de resultado |
| Mão crescia sem limite | **limite de 5 cartas na virada do turno**: `endTurn` para em `END_PHASE` e o jogador escolhe o descarte (`discardCard`) |
| `getValidMoveCoordinates` oferecia casa FORA do tabuleiro: a janela de busca é um losango de raio 3 ao redor da unidade, e para quem está na borda metade dela cai fora. `moveTo` recusava depois ("Destination out of board bounds!") | `isInsideBoard` no helper. Invisível para o humano (o `HexGrid` só desenha o que é de dentro), mas era 15,8% de jogada ilegal na geração da IA, roubando vaga no corte de `ROOT_BREADTH`, que é feito ANTES da filtragem |
| `spl_raio` (Cadeia de Relâmpagos) exigia alvo a ≤5 do Rei só no handler; `getValidSpawnCoordinates` realçava inimigo longe demais e o clique era recusado depois | limite virou `RAIO_MAX_DIST_FROM_KING`, exportado, e os dois lados leem dele |
| O bloqueio de caminho do **Lanceiro** existia só em `validateMove`: com o Corcel (movimento 2) e um inimigo no meio, `isValidMovePosition` acendia a casa e `moveTo` recusava o clique depois — a mesma forma do realce fora do tabuleiro, e a mesma §3.2 | a checagem entrou nas duas. Medido em auto-jogo: 10 de 5589 ofertas de movimento ilegais (0,18%) → 0 de 8194 (0,00%) |
| O **Cavaleiro** atravessava unidade: `validateMove` só cobrava linha reta e alcance, e a Investida só cobrava a casa de CHEGADA. O Lanceiro, com a mesma linha reta, era barrado desde sempre | `bloqueiaCaminho` em `unitBehaviors.ts`, chamada pelo redutor, pelo helper de realce e pela investida; o Amuleto da Ilusão continua passando |
| `getValidSpawnCoordinates` acendia casa de invocação para carta que o jogador não podia pagar, e `playCard` recusava o clique com "Mana insuficiente" | mana entrou no helper. Relatado como "não consigo colocar o Arqueiro" |
| Id de unidade invocada vinha de `Math.random`, e `stateKey` inclui `u.id`: a MESMA invocação a partir do MESMO estado gerava chaves diferentes e a tabela de transposição nunca reaproveitava o ramo | `nextUnitId` (`shared/src/unitIds.ts`), contador que mora no estado (`unitSeq`, copiado no clone) |

### IA (`shared/src/aiEngine.ts`)

A busca não era "imprecisa": era estruturalmente inválida.

- `getPossibleActions`/`simulateAction` **nunca trocavam o turno**. As jogadas do
  oponente lançavam "not your turn", viravam `null`, e o nó devolvia `-Infinity` →
  `+Infinity` no pai. **Toda jogada parecia vencedora.** → ação `END_TURN` + negação
  condicional.
- `evaluateState` **não era soma-zero** (o bônus de influência só era somado para um
  lado): medido `eval(p1) = eval(p2) = 920`. → termo movido para dentro de
  `calculateSideValue`.
- Hash Zobrist só via posição/dono/classe: HP, buffs, mana e mão colidiam na tabela
  de transposição, que ainda era um `Map` global entre partidas, com flag calculada
  depois de `alpha` ser mutado. → chave completa, escopo por busca, flag contra o
  `alpha` original.
- `HEAL` era um tipo de ação que nunca era gerado — o Clérigo era inútil para a IA.
- Null-move pruning passava a vez sem `endTurn` (estado inconsistente) e sem guarda
  de zugzwang. → removido.
- Acrescentado aprofundamento iterativo com orçamento de tempo.

### Cliente

| Problema | Correção |
| --- | --- |
| Dois laços de IA independentes (`useBot` + agendamento de `triggerEndTurn`), cada um com seu guard | `useBot` virou gatilho fino para `runAiTurn`, guard único |
| `runAiTurn` girava para sempre se o motor recusasse uma ação (os wrappers engolem o erro) | limite de ações, deadline e detecção de ação sem efeito |
| `surrender()` dava a vitória a quem desistia no modo solo (`myRole` é `null` fora do PvP) | usa o jogador local |
| `GameOverUI` fixava `winner === 'p1'`: no PvP, quem vencia como convidado via "Derrota" | calcula pelo papel local |
| Fim de partida no PvP expulsava os dois jogadores para o menu antes da tela de resultado | mantém a tela; só volta ao menu quando a sala fecha sem fim de jogo local |
| `decrementTimer` nunca era chamado: o cronômetro ficava congelado em 60s | tick real; ao zerar passa o turno no PvP e apenas para no solo |
| `persist` guardava `currentView`, `lobbyId`, `myRole`, `isPvP`…: um reload reabria sessão PvP morta | persiste só a partida |
| Estado final da animação sobrescrevia ações feitas durante a janela | `actionGuard` + `isResolving` |
| A animação era dona do estado de jogo: o wrapper agendava o resultado num `setTimeout` e qualquer ação na janela o cancelava — o ataque não acontecia, com a ação do atacante já gasta | separação simulação/apresentação: o wrapper aplica o resultado na hora e a animação virou desenho puro; o morto fica na tela por `dyingUnits` |
| Recusa do motor em movimento, ataque e cura parava num `console.warn`: do lado de quem joga o clique não fazia nada, sem uma palavra. É a classe de bug mais cara daqui (§3.5 manda olhar o console justamente por isso) | o motivo vai para o log de combate, como o caminho da carta já fazia |
| A faixa da mão (`pointer-events-auto` de ponta a ponta) cobria as quatro casas da fileira de baixo no desktop — a fileira do Rei do p1. Clique não chegava ao motor: nada acontecia, sem recusa no log | a faixa deixou de receber clique (só a mão recebe) e o tabuleiro reserva a altura dela. Rede nova: `npm run cliques` |
| Unidades do Sandbox nasciam sem `abilityCooldown` (especial sempre disponível) | descoberto ao tipar o store; corrigido |
| `HexMap` montava um `GameState` falso com `as any`, sem `players` nem `sandboxMode` | estado de preview derivado do estado real |
| **O corpo não caía** (7.7): `quedaDeCorpo` existia em `art/motion.ts` e nenhum componente a usava — o morto ficava de pé, inteiro, e sumia de um quadro para o outro. Ligada, o framer-motion escrevia `opacity="0"` como ATRIBUTO no SVG em vez de animar, porque `initial` só vale na montagem e o grupo já estava montado desde que a peça era viva | a queda entrou numa camada de dentro (a de fora carrega a POSIÇÃO) e o grupo remonta por `key` quando a peça vira corpo. Achado em quadro congelado |
| O anel de baque nascia em `scale 0.35`, ou seja, DENTRO da medalha da peça: o impacto existia e não aparecia. E a flecha, com haste de 0,3 de casa e ponta de 7px, lia como poeira no ápice do arco | medidos em quadro congelado e redesenhados; `impacto` passou de 100 para 130ms (o ataque inteiro usa os 250ms do orçamento, e não mais 220) |
| O corpo ficava ~130ms a mais na tela depois de ter terminado de tombar, invisível, com a casa ainda ocupada no desenho | o prazo de `dyingUnits` virou `DURACAO.morte`, não `impacto + morte` |
| `prefers-reduced-motion` só valia para o CSS, e nenhum efeito novo é CSS | `MotionConfig reducedMotion="user"` na raiz, com teste que cobra a fiação |
| O logo do menu e do login era `hexum.png`: 8,9 MB, mais pesado que todo o resto do `dist/` somado, e pintado no par de cor de jogador APOSENTADO (verde e roxo) — a porta de entrada contradizia o tabuleiro | `art/marcaCaminhos.ts` + `art/Logotipo.tsx`: marca e lockup em vetor. `dist/` 9,6 MB → 0,98 MB, e `client/src/assets/` sem raster nenhum (teste cobra zero) |
| `public/favicon.svg` era o raio roxo do template do Vite (9,5 kB), que não é a marca de nada | gerado da mesma geometria por `npm run marca` (705 bytes), com teste que falha se o versionado divergir do código |
| `Logotipo` recebia `largura="100%"` **e** as classes `md:w-[340px] lg:w-[400px] …`: estilo inline ganha de classe, então os cinco pontos de corte eram letra morta e o lockup saía maior no celular (358px) do que no desktop (300px) | ou `largura`, ou classe — nunca as duas. Medido no navegador nos quatro tamanhos: 440 / 440 / 400 / 220 |
| As duas fontes vinham com o subconjunto **latino estendido** (93 kB) para uma UI que fala só PT e EN | saíram. Varrido o código inteiro: nenhum caractere cai na faixa do estendido, e o que cai fora do latino (emoji, `═`, `≤`, `→`) já caía fora das duas |
| A escolha do efeito por classe era uma cadeia de oito `if` escrita DUAS vezes, idêntica: uma para a jogada local (`combatActions`) e outra em `triggerRemoteVfx`, o caminho do PvP. A de feitiço também, e uma das cópias mapeava id de carta para **nome de campo do store em texto** — errar uma letra ali não dava erro nenhum, o feitiço só não desenhava | `art/efeitoMap.ts`: `EFEITO_DE_ATAQUE` e `EFEITO_DE_CARTA`, como dado, lidos pelos dois caminhos. Sete agendadores viraram um (dois deles eram byte a byte o mesmo código) |
| Quinze campos `active*` de efeito no store, enumerados em cinco lugares — e um deles era uma lista de limpeza escrita à mão com NOVE dos quinze: esquecer um deixa o efeito preso na tela para sempre, sem erro de tipo e sem erro de execução. Cinco dos quinze desenhavam o mesmo `Conjuracao variante="bencao"` | um campo, `efeitoAtivo` |
| Dez literais `800`/`1000` de `animationDuration` no caminho dos feitiços e dois `600` na cura não passavam por `DURACAO`: o tabuleiro ficava travado 800–1000ms enquanto o desenho acabava em 520, e a cura segurava a classe CSS 300ms depois de o `@keyframes` terminar | tudo por `DURACAO`/`RITMO`, com varredura que reprova `setTimeout` com número cravado |
| O botão de ATALHOS, que é de TECLADO, aparecia no CELULAR e cobria o meio da primeira carta da mão: o toque não selecionava a carta, sem recusa no log. `BotaoFlutuante` escrevia `display` inline, e estilo inline ganha de classe — o `hidden md:flex` de quem chamava era letra morta | o `display` saiu para a classe, com base `flex` (com `inline-flex` o `hidden` do Tailwind continuava perdendo). `npm run cliques` passou a medir as cartas da mão também |
| A coluna de botões flutuantes do celular começava a 100px do fundo, e a carta da mão tem 131px: a lupa cobria o TOPO da última carta | a coluna subiu para 156px, e a conta virou constante nomeada |
| O painel de detalhe da carta nascia metade FORA da tela no celular, por cima do HUD: `relative` e `fixed` estavam na mesma lista de classes, vencia o `relative`, e `top-1/2 -translate-y-1/2` passava a contar da posição estática. Medido: caixa em y = -132 de 263 de altura | o `position` sai de um lado só. E `estreito` (a leitura de `innerWidth`) ganhou ouvinte de `resize`: congelava no primeiro render, então girar o aparelho deixava o painel no modo errado |
| Tocar quatro vezes numa carta cara enchia o log de `Mana insuficiente.` idêntico, e no celular o painel tem 160px: as cópias empurravam para fora da tela tudo o que tinha acabado de acontecer | linha repetida CONTA (`×6`) em vez de empilhar; de quebra o id da linha virou contador, porque `Math.random` podia repetir `key` |
| O log do fim de turno ainda dizia `Purple's turn ended` — o par de cor de jogador APOSENTADO vivo em texto, enquanto o tabuleiro pinta azul e vermelho | `Red` |

### PvP, autenticação e infraestrutura

| Problema | Correção |
| --- | --- |
| `useAuth` era um mock: uid gerado no initializer do `useState` (diferente por instância do hook e a cada reload) e todo o código de login inalcançável | Auth anônima do Firebase (sem tela de login) + `VITE_AUTH_MODE=firebase` para ligar contas |
| Nenhuma regra de segurança versionada | `firestore.rules`, `firebase.json`, `firestore.indexes.json` |
| Entrar por código lia as 20 salas mais recentes e filtrava no cliente — salas antigas inacessíveis, sem transação, e todo mundo lia partidas alheias | índice `lobbyCodes/{CODE}` + transação; leitura da sala restrita aos participantes |
| `saveMatchResult` escrevia nas estatísticas dos dois jogadores | só o placar do jogador local |
| `initializeApp` não lança com credenciais `undefined`, então o `try/catch` "offline" nunca protegeu nada | validação explícita das variáveis |
| Snapshot remoto era aplicado sem validação | `shouldAcceptRemoteState` recusa escrita fora do turno e estado que volta no tempo |
| `npm run dev` na raiz não existia (o README mandava usar) | scripts na raiz |
| Testes do cliente sem script que os rodasse; `shared/` sem nenhum teste | scripts + suíte de regressão |
| 153 erros de ESLint | zero |
| Sem CI | `.github/workflows/ci.yml` |
| Dois testes de PvP tautológicos (chegavam a afirmar `JSON.stringify(x) === JSON.stringify(x)`) | substituídos por testes da lógica real extraída |
| Bundle único de 868 kB, com o aviso apenas silenciado | code-splitting por vendor (app: 197 kB) |
| Lixo versionado na raiz (`mech*.txt`, `sprite*.txt`, `test_ai*.ts`, `ai_tournament_results.json`) e 4 imagens sem referência | removidos; a cobertura dos scripts virou `selfPlay.test.ts` |

### Encontrado ao rodar o jogo no navegador

Verificação com Chromium/Playwright numa partida real contra a IA — coisas que
typecheck, lint e teste unitário não pegam:

- O baralho é feito de ids `hero_*`, mas a resolução de nome só tratava `unit_*`:
  toda invocação logava o id cru (`Played HERO_LANDSKNECHT`).
- Os logs interpolavam `unit.unitClass`, que é sempre o identificador interno em
  português — no modo inglês saía "The Lanceiro marched...". Agora passa por
  `getClassDisplayName`.

Confirmado no mesmo teste: menu e tabuleiro renderizam, o cronômetro corre
(58s → 54s), a IA avança unidades, invoca tropa, faz oferenda de mana e encerra
o turno, e o único erro de console é o bloqueio TLS do Google Fonts pelo proxy
do ambiente — não é do projeto.

---

### Medido depois, em auto-jogo (e o que isso desmentiu)

A suíte de auto-jogo virou instrumento de medição. O que ela mostrou:

| Afirmação | Veredito |
| --- | --- |
| O reequilíbrio da eval "conserta o adversário solo" | **Falso.** Confronto direto: 45,5% (IC95 38,6–52,4), empate. O ganho foi de bancada — a eval antiga fazia toda partida acabar por rei morto em 12–16 turnos, escondendo o relógio do baralho |
| Buscar por ply de ação é a arquitetura errada | **Falso.** Profundidade 4 vence profundidade 2 em 63,3% (IC95 51,1–75,5). Profundidade converte em força |
| Ordenação de jogadas e determinismo valem pouco | **Falso.** Mesma profundidade, IA nova vence a antiga em 58,3% (n=300) e 59,2% (n=120) |
| Tirar a trapaça da IA (enxergar a mão e o baralho do adversário, e a ordem do próprio) enfraquece a IA | **Falso, nas duas metades.** 200 partidas cada, profundidade 3, lado alternado. Só a mão do adversário escondida: quem espia vence 46,0% (IC95 39,1–52,9). Mão **e** ordem do próprio baralho escondidas: 50,5% (IC95 43,6–57,4). Empate nos dois. A informação oculta não valia força nenhuma — o conteúdo da mão entrava na eval só pelo termo de economia (10 + custo×25, contra ~600 de uma peça), e nos nós do adversário a busca raramente chega fundo o bastante para a carta importar: gasta um ply só para passar o turno. A IA ficou honesta de graça |
| Parar de gerar jogada ilegal e devolver a tabela de transposição à IA vira força | **Falso — vira custo, não força.** 200 partidas, profundidade 3, lado alternado, árbitro único: motor novo vence 50,5% (IC95 43,6–57,4), empate. O que mudou foi o preço: 23,2 → 18,0 ms por jogada em profundidade 3 e 21,0 → 17,1 ms em profundidade 4 (−22% e −19%), com 15,8% → 0,0% de jogada ilegal na geração. Com a eval sendo boa e o corte em `ROOT_BREADTH` = 24, perder ~16% das vagas não custava partida: sobra desconto de tempo, que vira profundidade quando o orçamento aperta |

| Fazer a eval enxergar buffs deixa a IA mais forte | **Falso — e em peso cheio deixa mais FRACA.** Três duelos de 200 partidas, profundidade 3, lado alternado, árbitro único, contra a mesma eval sem termo de buff: peso cheio com escudo somando a cadeia de decaimento, 45,5% (IC95 38,6–52,4); peso cheio com escudo corrigido e fúria/provocar a zero, **43,0% (IC95 36,1–49,9)** — intervalo que NÃO inclui 50, piora real; peso 0,25, 50,5% (IC95 43,6–57,4), empate. Em peso cheio um veneno de 3 turnos vale 336 numa peça de 800 e a IA passa a EVITAR interagir com unidade com buff: não termina a peça envenenada ("já está morrendo") e não ataca a peça com escudo, que é como se tira o escudo. E ordenação aqui é corretude (`INNER_BREADTH` corta DEPOIS de ordenar), então termo grande reembaralha quem sobrevive ao corte. Fica em `BUFF_SCALE` = 0,25: neutro em força, e é o que faz carta nova com buff existente ser entendida pela eval |

Ganho total do cliente, ponta a ponta: **67,5%** (IC95 57,2–77,8) — nova em
profundidade 4 contra antiga em profundidade 3.

> **Ressalva importante:** esses números são todos de `simulateAction`, ou seja,
> do motor. Eles **não** mediam o jogo jogado: no cliente, todo ataque da IA era
> descartado antes de chegar ao tabuleiro (ver a armadilha dos wrappers na §4),
> então nada dessa força era perceptível jogando. Corrigido; medido no navegador
> depois da correção: contra um p1 que só passa a vez, a IA varre o tabuleiro
> até o turno 10. Custo: o turno da IA passou a levar 12–16s de parede, que é o
> tempo das animações das ~8 ações que ela de fato executa.

Custo medido da busca num meio-jogo real, que é o que calibra `AI_DIFFICULTY`:
profundidade 2 = 9ms, 3 = 92ms, 4 = 644ms, 5 = 5,4s por jogada (~7× por ply).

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
4. **O caminho de rede do PvP não foi testado contra um Firestore real.** As
   regras de segurança e a lógica pura (`pvpSync`, código de sala, transação)
   estão cobertas por testes, incluindo o emulador. O que continua sem
   verificação é a ida e volta real: latência, reconexão e `onSnapshot` contra o
   serviço de produção.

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
