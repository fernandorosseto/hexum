# Armadilhas — a história de cada uma

> Extraído do `CLAUDE.md` para que ele deixe de ser carregado inteiro em toda
> chamada. O `CLAUDE.md` §4 guarda a REGRA de cada armadilha, em uma ou duas linhas. Aqui está o caso que deu origem a ela: o que quebrou, como apareceu e o que foi medido. Leia a entrada da área antes de mexer nela — a regra sozinha diz o quê, e isto diz por quê.

---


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


## A virada do hexágono, o HUD espremido e o leque da mão (Fase 7.8-D)

- **A ORIENTAÇÃO DA GRADE SAI DA FORMA DA CAIXA, e isso foi medido nas duas
  pontas.** O tabuleiro de raio 3 mede `√3·(2R+1)` por `3R+2` lados — 12,12
  por 11 — e cresce até encostar na PRIMEIRA borda. Num telefone, quem limita
  é a largura: a grade deitada encostava nos lados e parava, e sobrava altura
  sem uso. Medido a 390×760: casas em 363×328 px, 93% da largura e **43% da
  altura**, com 166 px de vão vazio em cima. Virar 30° transpõe a conta e dá
  **367×406** (94% e 53%), com a casa indo de 60 para 67 px de bico a bico —
  28% mais área de tabuleiro.

  A tentação era virar e pronto. Mas a medição do OUTRO lado desmentiu a
  generalização: a 1280×800 quem limita é a ALTURA (o HUD em cima, a mão
  embaixo), e ali a grade em pé é pior — a casa cairia de 49,5 para 44,9 px, e
  o tabuleiro de 609 para 511 px de largura. Por isso a orientação não é uma
  constante nem um ponto de corte por tela: `orientacaoParaCaixa` compara as
  duas projeções na caixa medida e devolve a que rende a casa maior. Um ponto
  de corte por largura erraria o tablet em pé e a janela estreita no desktop.

  Quem mede é só o `HexMap`, com um `ResizeObserver` na própria caixa; ele
  guarda a orientação no módulo (síncrono, para quem lê `hexToPixel` fora de
  componente) e re-renderiza a própria subárvore, que é onde vivem tabuleiro,
  peças e efeitos.

  **O hexágono da MARCA não acompanha.** `pontosHexagono` e
  `pontosHexagonoChanfrado` ganharam um parâmetro de giro, mas o PADRÃO
  continua sendo bico para cima — é ele que desenha o pip de mana, o custo da
  carta, o "carregando" e a geometria de `marcaCaminhos.ts`, que gera o
  `favicon.svg` versionado. Girar o padrão para virar o tabuleiro giraria o
  logotipo junto e derrubaria `art/marca.test.ts`. Há teste cobrando as duas
  coisas: a família de ângulos da casa (0°, 60°, 120°) e que o padrão não
  mudou.

  A virada também trocou de eixo a ambiguidade do teclado. De bico para cima
  não havia vizinho exatamente acima e havia exatamente à direita; de topo
  chato é o contrário. Por isso o desempate de `hexNaDirecao` não pergunta a
  orientação: ele guarda a âncora no eixo PERPENDICULAR ao da seta (a coluna
  para quem sobe, a fileira para quem anda de lado) e, no primeiro passo —
  onde os dois candidatos empatam de verdade —, desempata por coordenada, não
  pela ordem em que `generateHexMap` varreu o tabuleiro. O teste roda nas duas
  orientações.

- **COLUNA ESTREITA NÃO CENTRA NADA: ela deixa transbordar, sem erro nenhum.**
  O HUD era uma fila `flex` com o botão de sair na frente, então o bloco do
  meio nascia empurrado pelo que vinha antes. Medido a 390×760: centro do
  bloco em 241 px numa tela cujo centro é 195, e o painel do p2 vazando 7 px
  para fora da direita. Virou grade de `minmax(0,1fr) auto minmax(0,1fr)`, que
  reparte o que sobra em partes iguais — mas aí apareceu o segundo meio do
  problema: `minmax(0,1fr)` deixa a trilha ficar MENOR que o conteúdo, e o
  painel do p1 passou 21 px da própria coluna e pintou por cima do "T" de
  "TURN 1". Nada no console, nada em teste unitário: só se vê em print.

  A correção não foi mexer na grade, foi fazer o conteúdo caber: no celular a
  medalha some (36 px que repetem o que o rótulo ao lado já diz) e a mana vira
  número ao lado de UM ponto, em vez de uma fileira de até seis — que a 13 px
  cada custava 88 px por lado. Com os dois painéis cheios a conta dava 433 px
  numa barra de 374. O desktop continua com medalha e pontos.

- **A MÃO É UM LEQUE quando não cabe.** Com quatro cartas num telefone de 390
  a quarta ficava fora da tela: a faixa rolava (7.8-C), mas rolar ESCONDE, e
  carta que não se vê não se considera. A saída foi a da mão de carta de
  verdade: cada carta mora numa caixa que encolhe e a carta, de largura fixa,
  passa por cima da vizinha. O que destravava isso era `min-width` — o piso
  `auto` do item flex é o tamanho do conteúdo, e era ele que impedia o
  encolher e forçava a rolagem.

  Quem faz a conta é o flex, não o código: com três cartas nada encolhe e o
  leque nem aparece. Medido a 390×760 — 4 cartas: 86 px expostos cada; 5
  cartas: 65 px; 6 cartas (o limite de mão mais o descarte pendente): 52 px,
  todas na tela e todas clicáveis. A ÚLTIMA não encolhe, para a da ponta
  aparecer inteira.

  Isso obrigou a rede a aprender a diferença: `npm run cliques` reprovava
  carta coberta por carta, que aqui é o desenho. Hoje ele pergunta a coisa
  certa — cada carta expõe pelo menos 44 px (o alvo de toque confortável) e
  esse pedaço responde a `elementFromPoint`? Painel ou botão por cima
  continua reprovando como antes.

---

## Uma grade só, a barra no rodapé e o menu que não cabia (Fase 7.8-E)

A 7.8-D tinha deixado a orientação do tabuleiro ser **escolhida** pela forma
da caixa: em pé no celular, deitada no desktop, pela conta de qual das duas
rende a casa maior. Tecnicamente era o melhor aproveitamento possível. A
pergunta que derrubou isso veio do dono do projeto, e não era técnica:

> *"não seria melhor o tabuleiro do celular em todo tipo de tela, porque no
> pc fica bom também, e mantém um padrão do jogo"*

É o argumento certo. O tabuleiro é a cara do jogo — um print do celular e um
print do desktop têm que ser o mesmo jogo. E a versão adaptativa tinha um
efeito que a medição não mostra: a grade **girava ao vivo** quando a janela
mudava de forma, e com ela girava o significado das setas do teclado.

### O que custou, medido antes de aceitar

Na caixa do desktop (1120×544, já descontados HUD e mão), as duas projeções
dão:

| | lado do hexágono | tabuleiro |
| --- | --- | --- |
| bico para cima (o de antes) | 50,0 px | 609×550 |
| topo chato, viewBox de então | 43,5 px (−13%) | 477×528 |

Os 13% assustaram, mas **não eram todos geometria**. A conta pura diz −9,3%;
os outros 4 estavam no `viewBox`. O da grade deitada era `-700 -650 1400
1300` para um tabuleiro de 1455×1320 unidades — **menor que o tabuleiro**, de
propósito: com `overflow-visible` o que passa continua desenhado, e cada
unidade de folga vira `preserveAspectRatio` ajustando pelo lado que não
limita, ou seja, casa menor. O da grade em pé era `-670 -750 1340 1500` para
um tabuleiro de 1320×1455: 45 unidades de folga de cada lado na altura, que é
justamente o eixo que limita no desktop. Apertar para `1400` devolveu 7%.

O resto veio da reserva de baixo. No desktop a mão fica encostada à direita
(`md:justify-end`), então os 176px de `md:pb-44` reservados na largura toda
são quase todos vazios. Baixar para `md:pb-40` (160px) devolveu mais 3% — e
160 é o último passo seguro: as cartas do desktop começam a 146px do fundo,
então `md:pb-36` já as alcançaria.

Resultado: **526×582 no desktop** (lado de 48,0 contra 50,0), **367×406 no
celular** (contra 363×328 da grade deitada). O desktop paga 4%, o celular
ganha 28% de área de casa, e o jogo tem UMA forma.

O que some de código é tão importante quanto: `orientacaoParaCaixa`, o
`ResizeObserver` que media a caixa, o estado de orientação no `HexMap`, as
três tabelas `Record<Orientacao, …>` do `HexGrid` e o `giroDa` que as
animações chamavam. Sobra uma constante e uma projeção.

**O que NÃO mudou de propósito:** o padrão de `pontosHexagono*` continua bico
para cima, porque é dele que sai o favicon. E `hexNaDirecao` continua
desempatando pelo eixo perpendicular à seta — não porque haja duas
orientações, mas porque de topo chato não existe vizinho exatamente à
direita, e as duas setas horizontais empatam sempre.

---

## O painel que comia o clique das casas de destino

O relato:

> *"ao tocar numa peça, o painel de detalhe abre cobrindo o lado esquerdo do
> tabuleiro (…) no celular atrapalha mesmo, aí tem que clicar na lupa pra
> sumir"*

Medido a 390×760, com o Rei selecionado: o painel era uma caixa de **240×317
em `fixed left-0 top-1/2`** — 62% da largura, no meio exato do tabuleiro. As
TRÊS casas de destino do Rei caíam dentro dela, e `elementFromPoint` no
centro das três devolvia o painel. Não era tapar: era **comer o clique**. Sem
apagar o painel na lupa, o Rei não se movia.

Encolher não resolvia: a 390px de largura não existe coluna livre, e
verticalmente o tabuleiro ocupa 406 dos 548 úteis. Qualquer painel no meio
cobre casa.

A saída veio de um fato que já estava no layout e que ninguém tinha usado: **o
`App` esconde a mão sempre que há casa ou carta escolhida** — e é exatamente
quando o detalhe tem o que mostrar. Então os 156px reservados embaixo estão
livres, garantido, toda vez que o painel aparece. A barra cabe ali inteira
(155px medidos) e **não cobre casa nenhuma**: 0 de 3 realces cobertos, 0
bloqueados.

A carta inteira continua a um toque — na própria barra ou na lupa —, e aí ela
sobe do rodapé como gaveta. Nesse estado ela cobre o pé do tabuleiro, e isso
é escolha do jogador, não o padrão.

Três detalhes que só aparecem montando:

- **A barra é a mesma `Carta`**, em `pequena`, deitada ao lado do que só esta
  tela mostra (estados, artefatos, habilidade, regra). Não é um segundo
  desenho de carta — seria a terceira leitura de id de carta voltando.
- **O ✕ troca de lado.** Na carta ele mora FORA (`top:-10; right:-10`), senão
  cai em cima do nome, que é alinhado à direita. Na barra é o contrário: fora
  dela ele vira um alvo de 24px pairando sobre uma casa do tabuleiro. Dentro
  na barra, fora na carta aberta.
- **Os botões flutuantes são `z-50`, o detalhe é `z-40`.** Com a carta aberta
  eles ficavam por cima do nome e da janela. Enquanto ela está aberta, eles
  saem.

A regra do CLAUDE.md que sai disto: **no celular nada de jogo mora no meio da
tela.**

---

## O menu que não cabia e não rolava

> *"na tela inicial como jogar está muito próximo do 2026 hexum studios"*

Estava a **2px** numa tela de 390×760. Mas medindo a 360×640 apareceu o
defeito de verdade: a coluna do menu tem 565px de conteúdo mais 64 de folga
no alto, e o invólucro era `h-full flex flex-col justify-center` com
`overflow-hidden`. A coluna terminava **62px depois do fim da tela**: o botão
"Como jogar" ficava cortado e o de feedback, fora de alcance — e sem barra de
rolagem, porque `overflow-hidden` não dá uma.

Duas correções, as duas de posição:

1. **Quem rola, rola** — `overflow-y-auto` no invólucro. E aqui mora a
   armadilha: **quem rola não pode centrar com `justify-center`**. Num
   contêiner que rola, o que não cabe num `flex-col justify-center`
   transborda para CIMA, e o topo fica inalcançável: não existe rolar para
   antes do início. O padrão é `min-h-full` no filho — ele ocupa a tela
   quando sobra espaço (e centra) e cresce quando falta (e rola).
2. **O copyright entra no fluxo.** Era `absolute bottom-4` em toda tela, e
   contra um menu alto isso é dois textos no mesmo lugar sem erro nenhum. No
   celular ele vira o último item da coluna; `md:fixed` devolve o
   comportamento antigo no desktop, onde o conteúdo cabe sobrando.

Com isso ainda sobravam 64px de rolagem a 390×760, e o copyright só aparecia
rolando. Quatro pixels de cada um dos seis vãos da coluna (`gap-2 md:gap-3`,
no lugar de `gap: ESPACO.md` inline), `pt-12` no lugar de `pt-16` e o resto
nas folgas fizeram o menu fechar em **exatamente 760px**: a 390×760 cabe tudo
sem rolar. A 360×640 continua rolando, o que é correto — não existe arranjo
que caiba em toda altura de celular.

O vão teve que sair do `style` inline para a classe por um motivo já
conhecido da §4: **estilo inline ganha de classe**, e em `style` não dá para
variar por tamanho de tela.

---

## O cursor que apontava para o outro lado (Fase 7.8-F)

A 7.8-E virou o tabuleiro para topo chato. Na mesma semana entrou o PR #19,
os cursores vetoriais — e um deles, o **bloqueado**, é um selo hexagonal. Ele
nasceu de `pontosHexagono(9)`, que usa o padrão `BICO_PARA_CIMA` da marca.
Resultado: um selo apontando para cima pairando sobre uma casa apontando para
os lados. Nada quebra; só fica torto, e torto do jeito mais difícil de
enxergar — as duas orientações são o MESMO hexágono girado 30°.

O pedido foi direto: *"deixa o cursor acompanhando o tabuleiro"*.

### Onde a escolha podia morar

A primeira ideia era `art/cursores.ts` importar `GIRO_DO_TABULEIRO` de
`board/HexUtils.ts`, onde ele estava. Conferido antes de escrever:
`art/` **não importa de `board/` em lugar nenhum** — é uma fronteira de
camada de verdade, e quem a atravessa é `animations/`, que fica no meio.
Furá-la por uma constante de 20 caracteres seria pagar caro.

A constante foi para `art/tokens.ts`, ao lado de `BICO_PARA_CIMA` e
`TOPO_CHATO`, que já moravam lá. É onde ela deveria estar desde o começo: o
giro é APARÊNCIA, e a §4 já diz que a aparência sai dos tokens. `board/` e
`art/` leem do mesmo lugar sem se conhecerem.

### O corte não é simetria, é vértice a vértice

Girar o hexágono não basta: o corte do selo tinha que ir junto, e não por
capricho de simetria. Ele corre de **vértice a vértice** — é isso que o faz
atravessar o selo de ponta a ponta em vez de cruzar uma aresta no meio.

- Deitado, os vértices caem a ±30° e ±90°, e o corte ia a 30°.
- Em pé, caem a 0°, 60° e 120°.

Transpor o corte (o mesmo giro de 30° do hexágono) dava 60°. Montado e olhado
**a 28px, que é o tamanho em que o cursor existe**, o selo virou letra: lia
como "Ø" ou "N", não como proibição. A 120° é o espelho, com o mesmo problema.

Sobrou a horizontal — e ela é a melhor das três por um motivo que não é de
geometria: é a barra da placa de "entrada proibida", sem o vermelho (que aqui
é esmalte do p2). Das quatro variantes montadas lado a lado, é a única que se
lê sem pensar.

A lição que já estava na §4 e se repetiu: **desenho de 28px não se julga
ampliado**. Ampliado, as quatro variantes pareciam equivalentes.

---

## O painel que piscava, e a carta do inimigo que ninguém pediu (Fase 7.8-G)

Dois relatos de quem estava jogando no computador, que pareciam dois:

> "a carta fica aparecendo e sumindo quando jogo no computador, como tem
> espaço não seria interessante aparecer sempre a última carta clicada?"

> "eu clico no meu arqueiro, aí vou atacar o inimigo, preciso clicar nele, aí
> aparece a carta do inimigo na lateral esquerda — não tem necessidade, pq só
> tô clicando nele porque tô atacando"

Era **um**. A sonda de navegador mostrou a sequência inteira, em três cliques,
numa partida de verdade:

```
turno 3: meu Lanceiro em -1,1, inimigo em 1,-1
  [peça selecionada]      painel: "El Cid | UNIT | Phalanx Impact…"   ← a MINHA carta
  >>> clique no inimigo para ATACAR
  [logo após o ataque]    painel: null                                ← o painel SOME
  [2º clique no inimigo]  painel: "Landsknecht | UNIT | …"            ← a carta DELE
```

O clique que ataca **não** mostra a carta do adversário. Quem mostra é o
**clique seguinte**. E esse clique seguinte acontece o tempo todo justamente
porque o painel ficou vazio: o vazio lê como "o clique não pegou".

### Por que ele apagava

`CardDetailsUI` lia só `selectedHex` e `selectedCard`. E **toda ação do jogo
limpa os dois**: `attemptAttack`, `attemptMove`, `attemptHeal` e
`attemptPlayCard` fazem `set({ selectedHex: null })` no instante em que a
jogada entra no estado — o que é correto, porque a peça já agiu e a seleção
não quer dizer mais nada. O painel foi pendurado na seleção, e a seleção é
justamente o que se perde quando algo acontece.

Então o painel apagava **exatamente no instante em que tinha mais o que
dizer**: a vida nova do atacante, o estado que acabou de entrar, o artefato
que disparou.

### A memória é referência, nunca cópia

`ultimoDetalhe` guarda `{ tipo: 'unidade', id }` ou `{ tipo: 'carta', id }` —
e o painel relê `boardUnits[id]` a cada render. Guardar o objeto da peça seria
mais fácil e estaria errado de duas maneiras ao mesmo tempo:

- a vida mostrada seria a de **antes** do golpe, que é o oposto do que se quer
  ver depois de atacar;
- a peça morta continuaria em cartaz, e **corpo não se lê** — é a mesma regra
  de `dyingUnits`, que é vista e não entra no caminho de clique.

Com referência, as duas coisas se resolvem sozinhas: a vida é sempre a de
agora, e a peça que morreu simplesmente não está mais em `boardUnits`, então
o painel se apaga sem ninguém mandar. Há teste para os dois casos.

### Quem limpa a memória, e por quê funciona

A distinção que faz isso andar é sutil e vale escrever:

- as **ações** limpam a seleção com `set({ selectedHex: null })` direto — não
  passam pelos setters, então **a memória sobrevive**;
- o **✕**, o **Escape** e o clique fora do tabuleiro chamam
  `setSelectedHex(null)` / `setSelectedCard(null)` — e é o setter que zera a
  memória.

Não foi sorte: é o que dá ao painel a saída que a §4 exige de toda seleção.
Se as ações passassem pelo setter, não haveria memória nenhuma; se o ✕ não
passasse, não haveria como fechar.

### Coluna lateral só onde cabe coluna

E aqui a armadilha velha cobrou pedágio. Com o painel parado na tela em vez de
indo e vindo, medi o que ele cobre:

| tela | painel | casas cobertas | clique comido |
| --- | --- | --- | --- |
| 1280×800 | 232×296 em 16,80 | 0 | 0 |
| 1120×700 | 232×296 em 16,80 | 0 | 0 |
| **780×1100** | 232×296 em 16,80 | **2** — (-3,0) e (-2,-1) | **2** |

`elementFromPoint` devolvia o **painel** nas duas casas: é a armadilha do
painel fixo (§4) de novo, a mesma que comeu a fileira do Rei. Enquanto o
painel aparecia e sumia com a seleção, isso passava batido — a casa morria
por um segundo e voltava. Parado, morreria de vez.

O corte do `useEstreito` era 768 (`md`), que responde "é um telefone?". A
pergunta certa é outra: **cabe uma coluna ao lado do tabuleiro?** A 780 cabia
no papel e não cabia na tela. O corte virou 1024 (`lg`), e abaixo disso o
detalhe é a barra do rodapé da 7.8-E, que mora na faixa que a mão desocupa.
Medido depois: 0 casas cobertas a 1024, 1120 e 1280; 0 clique comido pela
barra a 390, 780 e 1010.

A lição: **tornar permanente o que era intermitente não é mudança de grau.**
Um painel que cobre uma casa por um segundo é um incômodo; o mesmo painel
parado ali é uma casa que não existe mais.

### O feedback saiu da partida

De carona, pelo mesmo relato: havia um "Feedback Beta" flutuando no canto
durante o jogo, e ele **escorregava 336px para a direita** quando o painel de
detalhe abria na mesma coluna — movimento sem informação nenhuma, num botão
que ninguém aperta no meio de um turno. Saiu; o botão de atalhos desceu de
`bottom-16` para `bottom-4` e a coluna esquerda ficou com uma coisa só. O link
continua no MENU, onde a pessoa está entre partidas: no alto no desktop e
debaixo de "Como jogar" no celular. Há varredura de fonte para que não volte.

---

## A carta que ninguém tinha mandado deitar (Fase 7.8-H)

Três relatos, olhando o construtor de baralho:

> "a cor da mana se confunde com o número de cartas, e tô achando as cartas
> muito largas. É interessante, ou já existe um padrão para as proporções de
> cartas, tiles, etc?"

A terceira é a que importa, e a resposta medida foi **não existe** — e o
estrago estava à vista:

| onde | tamanho | razão altura/largura |
| --- | --- | --- |
| mão | 92×131 | 1,42 |
| detalhe | 232×296 | 1,28 |
| construtor, celular | 175×201 | 1,15 |
| **construtor, desktop** | **242×201** | **0,83** |

A última é uma carta **deitada**, e ninguém escolheu isso. Veio de uma
combinação que parece inocente nos dois lados:

- `MEDIDAS` (`ui/Carta.tsx`) declarava só a **largura**, e a altura caía do
  conteúdo — nome + janela + faixa + três linhas de regra;
- o construtor mandava a carta `esticar` dentro de `grid-cols-2 sm:3 lg:4`,
  então a **largura** virava a da coluna (242px num monitor de 1280).

Largura por fora, altura por dentro, e a proporção no meio **sem dono**. Nem
`Carta.tsx` nem `DeckBuilder.tsx` estavam errados sozinhos: a proporção não
era de ninguém porque não estava escrita em lugar nenhum.

O detalhe que fecha o diagnóstico: o tamanho `media` foi desenhado com 158px
de largura e **nunca tinha aparecido na tela**, porque todo uso dele estica.
Um valor declarado, versionado e nunca visto.

### As outras proporções já tinham dono

É por isso que só a carta derivou. A CASA sai da matemática do hexágono (topo
chato de raio r mede 2r × √3r, razão 0,866, em `board/HexUtils.ts`); o GLIFO
sai da `GRADE` de 24; o texto sai de `TIPO`; o espaço sai de `ESPACO`. A carta
era o único objeto do jogo cuja forma dependia de quem a renderizava.

`PROPORCAO_DA_CARTA = 1,4` é a carta de pôquer (2,5 × 3,5 polegadas) — e não
foi escolha de gosto: a carta da MÃO já estava em 1,42 **por acaso**, e é a
que se vê mais. É **piso**, não gaiola: a carta nunca fica mais baixa que
largura × 1,4 e pode passar disso quando a regra é longa.

Depois: **1,399 a 1,418** em todo lugar, em todas as telas.

### O piso não empurra sozinho

Pôr `minHeight` no nó raiz não bastou. A carta é três camadas — raiz, borda,
face — e a sobra do piso ficava **por baixo** da face, como uma tira de borda
exposta embaixo. As duas camadas internas precisaram de `flex: 1` para
crescer; aí a sobra vai para o rodapé de stats, que já tinha `margin-top:
auto`. A carta respira embaixo em vez de esticar a janela. Há teste.

### Alargar não conserta texto longo

Com a carta de volta aos 158px, quase toda regra passou a cortar. Medi antes
de reagir:

| largura | altura | regra cortada |
| --- | --- | --- |
| 158 | 221 | **30/33** |
| 176 | 246 | 25/33 |
| 190 | 266 | 23/33 |
| 210 | 294 | 19/33 |

Mesmo a 210px — larga a ponto de reabrir o relato original — 19 das 33 ainda
cortam. **O texto é longo, não a caixa é estreita.** Alargar a carta para
caber regra é pagar o preço errado: a §6 fixa três linhas justamente para a
grade ter uma altura só.

O que faltava não era espaço, era **dizer que cortou**. A última linha se
apaga por máscara — e por máscara, não por degradê de cor: numa máscara só o
alfa conta, então `currentColor` serve e nenhum arquivo de `ui/` nomeia tinta
(que é o que `ui/superficie.test.ts` varre).

E a máscara é **condicional**, medida com `scrollHeight` contra
`clientHeight`. A primeira versão era incondicional e ficou bonita — mas
mentia nas 3 cartas que cabem, apagando uma frase que tinha terminado. Isso é
a §4 outra vez: realce não mente. Sonda de navegador: 33/33 acertos, 30
mascaradas.

### Forma não separa sozinha a 22px

O primeiro relato, e o mais simples: o custo de mana (hexágono) e a contagem
de cópias (quadrado cortado) eram **os dois de latão**, nos dois cantos de
cima da mesma carta. A forma distingue — e a 22px, lidos de relance, viram o
mesmo par de números dourados.

Latão é **recurso** (§4), e mana é recurso. Quantas cópias eu pus na receita
não é dado da carta: é chrome do construtor. Então o selo veste `moldura*`, a
mesma paleta dos rótulos e das bordas da tela, com aresta porque ele encosta
metade na carta clara e metade na moldura escura.

É a mesma lição do selo do cursor da 7.8-F, por outro caminho: **pergunte em
que tamanho o sinal existe de verdade** antes de confiar na forma.

### E a correção criou a segunda metade do problema

Tirar o latão resolveu a confusão com a mana e abriu outra, relatada na
mesma hora: *"escolheu uma cor escura pro fundo de onde mostra a quantidade
de cartas selecionadas, mas aí o fundo da página também é preto"*.

Estava certo, e a conta diz por quê. O selo ficou em `molduraAlta` = PEDRA[800]
= `#1B2027`; a página do construtor é `moldura` = PEDRA[900] = `#14181D`.
Luminância relativa: 27,5 contra 23,5 — **quatro pontos**. E o selo mora em
`top:-6, right:-6`, ou seja, **quase todo fora da carta**. Quem o lê não é a
carta clara: é a página. Ele só aparecia no pedaço que encavala o topo branco,
e nesse pedaço lia como um buraco.

O erro de raciocínio foi escolher a cor pensando na superfície que o selo
*decora* em vez da superfície sobre a qual ele é *desenhado*. Sinal que
encavala duas superfícies tem que separar das **duas**.

Cinco variantes renderizadas lado a lado no construtor, no tamanho real:

| variante | fundo | contra a página | contra o topo branco |
| --- | --- | --- | --- |
| `molduraAlta` (o de então) | PEDRA[800] | some | lê como buraco |
| PEDRA[600] | `#2E3742` | fraco | fraco |
| `molduraAresta` | PEDRA[400] | bom | bom |
| **`molduraTextoFraco`** | **PEDRA[300]** | **bom** | **bom** |
| `molduraTexto` | PEDRA[50] | ótimo | vira botão de fechar |

Ficou **`molduraTextoFraco`** com texto `moldura`: PEDRA[300] (`#8E9AA8`) no
tema claro e PEDRA[200] no escuro — nos dois, o cinza do meio. PEDRA[400]
servia igual, mas não existe chave de tema que dê PEDRA[400] no tema claro, e
cravar o valor reprova na varredura de cor. O branco separa mais e por isso
mesmo não serve: vira a coisa mais clara do canto superior direito, que é
exatamente onde mora um botão de fechar.

Medido depois: 152,4 contra 23,5 de luminância — **129 pontos**, contra os
quatro de antes. O teste em `ui/proporcaoDaCarta.test.tsx` cobra a separação
nos **dois** temas, não só no padrão, e cobra o nome da variável
(`moldura-texto-fraco`) para que a próxima troca de tinta tenha que passar
pela conta.

## O eixo que girou junto com o tabuleiro (Fase 7.10)

> *"Outra coisa que mudou na alteração do hexágono e que não pensamos nas
> consequências foi na movimentação das peças, mas acho que ficou até melhor,
> só vai precisar de ajuste."*

A 7.8-D trocou a orientação da grade de bico para cima para topo chato, e a
entrada daquela fase diz, com todas as letras, que o jogo não sabe disso:
`hexMath` é cúbico, e vizinhança, distância e linha de visão não perguntam
para que lado o hexágono aponta. Isso continua verdade. O que passou batido é
que **uma peça não falava em distância nem em vizinhança: falava em LETRA DE
EIXO.**

O Lanceiro era `unit.position.r === target.r` → proibido, no movimento e no
ataque. Com a grade de bico para cima, `r` travado era a **fileira
horizontal**, e a regra lia como "nunca anda de lado, só avança ou recua" —
peão, limpo. Ao virar topo chato, o mesmo `r` travado virou uma **diagonal
rasa de 30°**, e a regra passou a dizer "este Lanceiro não anda para
cima-esquerda nem para baixo-direita", que não quer dizer nada para ninguém.

Nenhum teste pegou, e não havia como pegar: todos os 239 testes do motor
falavam em coordenada cúbica, que é exatamente o nível em que **nada mudou**.
A regra continuou fazendo o que sempre fez. O que mudou foi o que ela
SIGNIFICA, e significado mora na tela.

### A conta que explica

Com `hexToPixel` de topo chato (`x = 1,5q`, `y = √3(r + q/2)`):

| eixo travado | antes (bico p/ cima) | depois (topo chato) |
| --- | --- | --- |
| **q** | diagonal | **↑↓ a coluna vertical** |
| **r** | **↔ a fileira horizontal** | **↖↘ diagonal rasa** |
| **s** | diagonal | **↗↙ diagonal rasa** |

Tudo girou 90°. Como só o Lanceiro nomeava eixo, só ele girou.

Há um detalhe que quase virou o segundo erro: os exércitos **avançam na
diagonal ↗↙** (o p1 nasce embaixo à esquerda, o p2 em cima à direita), então
"frente e trás" tinha duas leituras defensáveis — o eixo do avanço ou a
coluna da tela. Perguntar custou uma pergunta; adivinhar custaria a peça
inteira, porque é motor, helper de realce, IA, teste e documento.

### O que ficou

- **Lanceiro**: anda na coluna (↑↓, 1 casa), bate nas 4 diagonais (até 2).
  Andar e bater em eixos **disjuntos** — ele nunca bate para onde anda.
- **Arqueiro**: o espelho. Anda **só** nas diagonais; juntos, os dois cobrem
  as seis direções sem sobrar nem repetir. O ataque não mudou.
- **Cavaleiro**: o L. São as **seis casas a distância 2 na diagonal do
  hexágono** — as MESMAS que o Salto do Assassino alcança. A diferença entre
  as duas peças deixou de ser o destino e passou a ser o **caminho**.

A regra passou a viver em `ehColuna` e `ehDiagonalRasa`, que são o único
lugar do motor onde a regra encosta na orientação — e
`movimentoDasPecas.test.ts` trava a forma pela **direção na tela**, não pela
letra do eixo, convertendo a casa em ângulo com a mesma conta de
`hexToPixel`. Se alguém girar a grade de novo, a suíte falha em vez de
deixar uma peça mudar de caráter sozinha.

### O L que anda, e os dois desvios

Num hexágono, "um passo e outro virando 60°" chega ao destino por **dois
caminhos**, não um — as duas casas vizinhas tanto da origem quanto do
destino. Como o Cavaleiro **anda** o L (não pula; quem pula é o Assassino, e
o Salto dele é habilidade, que passa por cima), bastou decidir o que fazer
com os dois: exigir **um** livre, e ele contorna; exigir **os dois**, e ele
fica travado no meio do tabuleiro, que é justamente onde deveria ser mais
perigoso. Ficou um.

E o Corcel de Guerra caiu fora do Cavaleiro sem que ninguém tenha decidido
isso: `maxMoveDist` não tem onde entrar numa regra que diz "exatamente 2, na
diagonal". **Forma não tem alcance.** Para o Cavaleiro sobrou a outra metade
da carta (imunidade a conversão); está anotado no teste e na descrição, e o
lugar de reverter, se for o caso, é o alcance da Investida.

## A partida que acabava em silêncio, e em inglês (Fase 7.10)

> *"o rei morre o log tá só em inglês e não tem o motivo da derrota no log
> após o rei morrer, precisa colocar"*

Dois defeitos relatados numa frase só, e eles têm causas diferentes.

**O inglês.** `addCombatLog` (motor) sempre traduziu: ele lê `state.language`
e escolhe. Mas `addLog` (store) recebe **texto pronto**, então quem chama é
quem tem que escolher o idioma — e a linha de fim de turno estava cravada:

```ts
get().addLog(`${pId === 'p1' ? 'Blue' : 'Red'}'s turn ended.`, pId);
```

É **a linha mais repetida do log**, uma por turno. Sozinha ela bastava para a
narração inteira parecer não traduzida, mesmo com todo o resto em português —
e o relato veio exatamente quando o rei morreu, porque é aí que a pessoa para
e lê o log. A rendição tinha o mesmo defeito. A reprodução foi direta: o
mesmo ataque com `language: 'pt'` e com `'en'`, lendo `logs` pelos dois
caminhos.

(De quebra, o `'Blue' : 'Red'` cravado era o mesmo bug da §4 que já tinha
aposentado o verde/roxo do texto do log: cor de jogador saindo de dois
lugares. Virou `ladoDoJogador`.)

**O silêncio.** A partida terminava sem dizer nada. `winner` e `winReason`
entravam no estado, a tela de resultado subia, e o log — que é a narração do
que aconteceu — parava no meio de um ataque qualquer. Quem fechasse a tela
para reler o tabuleiro ficava sem saber por que acabou.

Terminar partida acontece em **quatro** lugares (morte do rei no ataque,
morte do rei por feitiço, relógio zerado, rendição), espalhados entre o motor
e dois arquivos de store. Escrever a linha nos quatro é a forma exata do bug
da §3.2 — a mesma regra em lugares que saem de sincronia. O anúncio foi para
uma **inscrição única na transição de fase**, que é para isso que
`subscribeWithSelector` já estava no store.

E aí apareceu o terceiro defeito, que só existe por causa da separação
simulação/apresentação: o anúncio saía **antes** do golpe.

```
🏁 Fim de partida — O Rei caiu. Azul venceu.
O impacto do Cavaleiro atingiu o Rei com força: 1 de dano. 💀 O Rei sucumbiu.
```

O estado de jogo já é final quando o wrapper volta (§4), então a fase vira
`GAME_OVER` no instante do clique — enquanto o log do ataque é escrito lá
dentro do agendador, junto do baque. O log contava a partida de trás para
frente. A espera virou `RITMO.anuncioDeFim` (600ms: cobre o golpe de 120 e a
queda do corpo de 320, e ainda sobra antes dos 2000 da tela de resultado), e
não existe com a animação desligada, onde não há agendador nenhum para
esperar.

## A formação que o peão não cabia mais (Fase 7.11)

### O sintoma

Nenhum. Nada quebrou, nada deu erro, nenhum teste reprovou. A partida abria e
funcionava. Só que o Rei abria na PONTA da própria formação e um Lanceiro
nascia em cima dele, na casa da coluna.

### Por que isso virou problema sem ninguém mexer nela

A formação era de antes da 7.10, quando o Lanceiro ainda andava por distância
e não nomeava eixo nenhum. Com a peça virando peão — anda na COLUNA, 1 casa —,
a casa logo acima do Rei deixou de ser uma casa qualquer:

- é a **única vizinha do Rei que fica no meio dos dois flancos**, e portanto a
  casa natural de invocação;
- e é a casa para onde o Lanceiro **não** anda, porque ele anda na coluna
  DELE, não na do Rei.

Ou seja: a peça que estava lá era a que menos tinha o que fazer ali, e ela
tapava justamente o que o Rei precisava. A regra mudou numa fase, a
consequência apareceu na geometria de outra, e entre as duas não havia nada
que ligasse uma coisa à outra — nem teste, nem documento.

### A correção

A cunha, na PONTA do tabuleiro: Rei na casa que se sobressai na base — o fim
da coluna do meio —, um Lanceiro em cada diagonal dele, coluna livre no meio.

```
       0,2          ← a casa da COLUNA, vazia: é por ela que o Rei invoca
 -1,3       1,2     ← as duas diagonais do Rei
       0,3
```

No p1 isso lê ↖ e ↗; no p2, que é a coordenada negada (`0,-3` com `1,-3` e
`-1,-2`), lê ↙ e ↘.

A ponta encaixa porque ela tem **só três vizinhas dentro do tabuleiro**, que é
exatamente o tamanho da cunha: as duas de canto para os Lanceiros e a do meio
livre. O preço é real e está medido no teste: ali o Rei tem UMA casa de
invocação, não duas.

### A armadilha que fica

**O teste não procura as setas de um dos lados.** Foi a primeira versão que eu
escrevi, e ela passava — porque eu tinha construído a formação errada e depois
escrito o teste que a descrevia. Uma seta literal descreve o p1 e mente sobre o
p2; pior, ela trava a posição em vez de travar a FORMA, e qualquer giro futuro
da grade vai fazer o teste falhar pelo motivo errado (ou passar pelo motivo
errado).

O que o teste cobra é o que a forma SIGNIFICA:

- cada Lanceiro é vizinho do Rei, numa diagonal rasa, nunca na coluna;
- um tem `q` menor que o do Rei e o outro `q` maior — um de cada lado;
- existe **exatamente uma** casa vizinha dos três, ela é a da coluna, está
  vazia, e está mais perto do centro do tabuleiro que o Rei;
- o p2 é o p1 com a coordenada negada.

É a mesma lição da entrada ["O eixo que girou junto com o
tabuleiro"](#o-eixo-que-girou-junto-com-o-tabuleiro-fase-710): o que se trava é
a direção na tela e o papel da casa, não a letra nem a seta.

## A peça que não saía da própria coluna (Fase 7.12)

### O sintoma

"Não achei tão interessante a movimentação nova." Nenhum erro, nenhum teste
vermelho, nenhum log. Só uma partida que não dava vontade de jogar.

### O que a medição mostrou

Sessenta partidas de auto-jogo na regra antiga (num worktree em `c51f36b`),
sessenta na nova, e duas partidas no navegador clicando peça por peça.

| | antes da 7.10 | depois |
| --- | --- | --- |
| opções de movimento do Lanceiro | 3,24 | **1,62** |
| opções do Cavaleiro | 8,59 | **3,89** |
| opções do Lanceiro na hora de mexer | 3,01 | **1,37** |
| ataques do Lanceiro por turno | 1,40 | **1,01** |
| duração da partida | 12,6 turnos | **17,5** |
| invocações por partida | 8,2 | **11,5** |

1,37 opções quer dizer que, na maioria das vezes em que o Lanceiro andava, ele
tinha uma escolha só — e metade delas era para trás. A partida ficou 39% mais
longa fazendo menos: menos combate por turno, mais invocação.

### A causa: um invariante que ninguém escolheu

As duas regras novas CONSERVAVAM alguma coisa, e ninguém tinha olhado para
isso:

- O Lanceiro andava só na coluna, então **`q` nunca mudava**. Cada Lanceiro
  morria na coluna em que nasceu: **7 das 37 casas**, 4 nas colunas curtas.
- As seis casas do L (distância 2, fora de linha) conservam **`(q−r) mod 3`**,
  que é a cor do hexágono. O Cavaleiro virou bispo: **13 das 37**.

Antes da 7.10 todas as peças alcançavam as 37. Medido por BFS sobre os
destinos legais num tabuleiro vazio, não deduzido.

E no navegador, a partida real:

```
turno 1   Rei mover:1   Lanceiro mover:1   Lanceiro mover:1
```

Três peças, um lance forçado cada. **O turno 1 não tinha nenhuma decisão.**

### A correção

- **Lanceiro**: coluna (↑↓) **mais as duas diagonais da FRENTE**. Alcance
  volta a 37/37, opções a 3,24. E andar passa a se sobrepor com bater — que é
  a tensão que faz o peão do xadrez valer alguma coisa, e que a 7.10 tinha
  removido ao deixar os dois eixos disjuntos.
- **Cavaleiro**: o L vira as **doze casas a distância 3 fora de linha**, que
  trocam a cor (`Δ(q−r) mod 3 ∈ {1,2}`). Alcance 37/37, opções 5,84.

Depois: Lanceiro 2,89 opções na hora de mexer, partida em 14,6 turnos, 9,7
invocações. O Cavaleiro **não** ficou forte demais — a busca passou a usá-lo
um pouco menos, porque a distância 3 passa do alvo.

### A armadilha que fica

**Toda regra de movimento conserva alguma coisa — pergunte o quê, antes de
achar bonita.** O teste a fazer é de uma linha: BFS sobre os destinos legais,
a partir de cada casa. Se a peça não alcança as 37, existe um invariante, e
ele vai aparecer no jogo como tédio muito antes de aparecer como defeito.

E **elegância de regra não é qualidade de jogo**. "Andar num eixo e bater em
outro, disjuntos" e "as mesmas seis casas do Salto, só que andando" eram as
duas frases mais bonitas da 7.10. Eram também as duas causas. O que ficou no
lugar é menos simétrico e joga melhor: o Lanceiro divide duas diagonais com o
Arqueiro, e as três formas do anel se repartem sem sobrepor — 18 em linha para
a Investida, 12 fora de linha a distância 3 para o L, 6 a distância 2 para o
Salto do Assassino.

---

## O cavalo que alcançava tudo e mesmo assim lia como salto (Fase 7.13)

### O sintoma

Uma frase do dono do projeto, depois de jogar a 7.12: *"não gostei desse
movimento"*. A medição dizia que estava tudo certo — alcance 37/37, cor
trocada, mobilidade de volta ao patamar de antes do 7.10 —, e mesmo assim a
peça estava errada na tela.

### A causa

O L longo (distância 3, fora das linhas retas) resolvia o problema que a 7.12
foi medir, e só esse. O que ele não resolvia é que **ninguém via o Cavaleiro
andar**. Três coisas conspiravam:

1. **A forma não tinha um caminho, tinha três.** Cada casa do L longo tem
   exatamente três caminhos mínimos, e a regra era "basta um livre". Isso é
   correto e é impossível de ler: de fora, a peça some de um lado e aparece
   três casas adiante, e nada no desenho diz por onde ela passou. O bloqueio
   também fica arbitrário — tapar uma casa não faz nada, tapar duas faz.
2. **A animação interpolava de ponta a ponta.** `animate={{x, y}}` com mola:
   a peça atravessa o percurso no auge da velocidade. Em linha reta isso
   passa geometricamente pelo centro da casa do meio, mas passa SEM PARAR, e
   o olho não lê "andou duas", lê "pulou".
3. **O Corcel de Guerra não tinha onde entrar.** `maxMoveDist` não cabe numa
   regra que diz "exatamente 3, fora de linha", então o artefato de movimento
   simplesmente não valia para a peça de movimento. Era um sintoma, não um
   defeito à parte: forma sem distância não aceita modificador de distância.

### A correção

A marcha: as seis direções retas, até `maxMoveDist` (2 de base, 3 com o
Corcel). Mesma forma da Investida, uma casa mais curta. E `marchaDePeca` em
`art/motion.ts`, que reparte o percurso em trechos iguais — um
`DURACAO.passo` por casa — para a peça POUSAR em cada uma.

Medido no navegador, quadro a quadro, numa marcha de (0,0) a (2,0):

| t (ms) | posição | |
| --- | --- | --- |
| 45 | 640,413 | sai de (0,0) |
| 125 | 720,459 | |
| 158 | 725,462 | **pára em (1,0)** |
| 274 | 810,511 | chega em (2,0) |

229ms, que é 2 × 110. Nos trechos a peça anda ~20px por quadro; nos dois
quadros do meio, 5. É essa hesitação que o olho lê como passo.

### O que separa a Investida agora

Deixou de ser a FORMA e passou a ser o PREÇO: a terceira casa, +2 de dano,
chance de Atordoar — ao custo do turno inteiro. É uma distinção melhor do que
"outro desenho", porque o jogador não precisa decorar duas geometrias para
saber o que a habilidade compra.

### A armadilha que fica

**Alcance não é legibilidade.** A 7.12 mediu de quantas casas a peça alcança
quantas e deu 37/37 nas duas peças; o que ela não tinha como medir é se
alguém CONSEGUE VER a peça ir até lá. São dois requisitos, e um teste de BFS
só cobre o primeiro. A pergunta que faltava: *desta forma, dá para apontar o
caminho com o dedo?* Se a resposta é "depende, são três", a forma é um salto
com regra de bloqueio, não um andar.

E o corolário de ferramenta: **o modificador que não cabe é um aviso.** Que o
Corcel não tivesse onde entrar no L não era um detalhe de balanceamento — era
a regra dizendo que ela não falava a língua do resto do jogo.

---

## A mira que existia no DOM e não chegava ao olho (Fase 7.14)

### O sintoma

*"A marcação do inimigo que consigo acertar acaba sumindo."* Com uma foto do
tabuleiro em jogo: três inimigos adjacentes, um deles alvo, e do realce dele
sobrava **um fiapo dourado no canto superior direito do hexágono**. Os outros
três traços não estavam em lugar nenhum.

### A causa

A mira (quatro traços nos chanfros, da 7.3) era desenhada na camada de sinal
do `HexGrid`, e o `HexMap` renderiza `HexGrid` **antes** do `UnitLayer`. Em
SVG quem desenha por último fica por cima: a medalha da peça cobria a mira.

E cobria inteira por causa de um segundo número. `tracosDaMira` tinha
`AFASTAR = 0.97`, que puxa os traços para DENTRO da casa. Esse 0,97 tinha a
sua própria história: a primeira versão usava 1,06, os traços invadiam a casa
vizinha, e o tile da vizinha — desenhado depois, na mesma camada — pintava por
cima deles. A correção da época foi encolher.

As duas versões erravam a mesma coisa. **Alvo é SEMPRE casa ocupada** — é o
inimigo que se pode acertar —, então o miolo da casa é exatamente onde a mira
não pode morar. E o problema nunca foi a geometria: era a camada.

O detalhe que fez isso durar: o sinal **existia**. Estava no DOM, com
`data-realce="alvo"` correto, e `tabuleiroCheio.test.tsx` contava os quatro
traços e conferia a cor do dono. Tudo verde. O que nenhum teste perguntava é
se aquilo chegava ao olho.

### A correção

`board/CamadaDeMira.tsx`: camada só da mira, entre o `UnitLayer` e a
`CamadaDeEfeitos` — acima das peças, abaixo dos golpes. E `AFASTAR` volta
para 1,04, a BORDA da casa, que é justamente o que a medalha (redonda) não
ocupa; numa camada própria, o tile da vizinha já não tem como pintar por cima.

Junto veio a respiração: opacidade de 1,0 a 0,55 e de volta, em 1,4s. **Não
chega a zero** de propósito — a mira acende em 3 a 6 casas ao mesmo tempo, e
um pisca-pisca que apaga deixa o sinal ausente metade do tempo, justo quando
o jogador está escolhendo o alvo. Chamar o olho e sumir são coisas
diferentes.

O `dur` saiu para `PULSO`, uma tabela nova em `art/motion.ts`, ao lado de
`DURACAO` e `RITMO`: pulso não é efeito, fica no ar enquanto o sinal existe,
e por isso o `ORCAMENTO` da §9 não se aplica — cobrar o teto de um efeito o
faria piscar rápido demais. De quebra, o `dur="3s"` cravado no JSX do ponto de
movimento virou `segundos(PULSO.movimento)`, e a lente da câmera lenta passou
a alcançá-lo.

### A armadilha que fica

**Teste de existência não é teste de visibilidade.** Contar os quatro traços
no DOM e conferir a cor deles passa com o realce inteiro debaixo de uma peça.
A pergunta que faltava é de ORDEM: *o que é desenhado depois disto?* Agora há
teste para ela — `tabuleiroCheio.test.tsx` cobra que a primeira `<line>` da
mira venha depois do último nó com `data-unit-id`.

E o corolário: **antes de encolher um realce que some, descubra quem o está
cobrindo.** Se for a casa vizinha, encolher resolve. Se for a peça que está
em cima dele, encolher empurra o realce para mais perto de quem o cobre — que
foi exatamente o que a correção de 2026 fez, e por isso o defeito voltou numa
forma pior.

---

## O host que embaralhava a própria sorte (Fase 7.15)

### O que havia

`LobbyPage.handleCreate` chamava `createInitialState()` e passava o resultado
para `createLobby`. Essa função monta a partida INTEIRA: embaralha os potes de
artefato e de feitiço, embaralha o baralho resultante dos **dois** jogadores, e
reembaralha a mão inicial de cada um até sair pelo menos 2 unidades em 3 cartas.
O host publicava isso pronto, no documento da sala, e o guest aceitava.

Quer dizer: **o host sorteava a partida dos dois**. E não era preciso saber
programar muito para explorar: a função é determinística só na forma, não no
resultado — chamar de novo dá outra partida. Um host que quisesse trapacear
chamaria até gostar da própria mão e da do adversário, e publicaria essa. Nada
no protocolo tinha como notar, porque **um baralho embaralhado é tão plausível
quanto qualquer outro**. Não existe um "estado suspeito" para recusar.

Esse é o formato da trapaça que não deixa rastro: não é um valor fora do
intervalo, nem uma jogada ilegal, nem um estado que volta no tempo — coisas
que `shouldAcceptRemoteState` já barrava. É uma escolha, dentro do conjunto de
coisas legítimas, feita por quem não devia estar escolhendo.

### O que não resolveria

Esconder o sorteio. Fosse qual fosse a cerimônia em volta, o host continuaria
sendo quem roda a função — e quem roda, repete. Validar o estado também não:
não há o que validar.

### O conserto

Tirar o sorteio das mãos de um só. Cada lado sorteia METADE da semente e a
partida sai das duas, por commit-reveal:

1. O host sorteia `sementeHost` e publica só o **compromisso** dela, o SHA-256.
   Do hash não sai a semente, então o guest não aprende nada — mas o host também
   não pode mais trocá-la, porque qualquer outra semente dá outro hash.
2. O guest entra e publica a `sementeGuest` **aberta**. Pode: o host já está
   preso ao compromisso, então ver essa metade não lhe serve de nada.
3. O host revela. Os dois conferem o hash e derivam
   `sementeDaPartida(host, guest)`.

E aí veio o que o protocolo no papel não diz: **o estado inicial não precisa
mais atravessar a rede.** Com `createInitialState(recipes, semente)`
determinística, os dois clientes montam a mesma partida da mesma semente. O
campo `gameState` da sala nasce `null` e só ganha conteúdo depois da primeira
ação de verdade. Isso matou de brinde um defeito que já estava lá: o host
jogava com o estado que o store tinha (de um `createInitialState()` solto no
`clearLobbySession`) enquanto publicava OUTRO, e os dois clientes começavam em
tabuleiros diferentes até a primeira jogada sobrescrever.

### Três coisas que pareciam detalhe

**O compromisso tem que ser imutável.** Podendo reescrevê-lo, o host espera a
metade do guest, calcula que partida lhe agrada, e sobrescreve compromisso
**e** revelação juntos — a conferência passa sem reclamar, porque os dois
valores são dele. O commit-reveal viraria enfeite. A defesa é dupla de
propósito: regra do Firestore (`compromissoImutavel()`) e, no cliente, o
compromisso lido no primeiro contato guardado num ref e comparado a cada
snapshot. Quem depende só de regra de servidor para uma garantia de protocolo
está confiando em configuração.

**As duas metades são de escrita única.** Uma `sementeGuest` regravável deixa o
guest girar a metade dele depois de ver a revelação — o mesmo ataque, pelo
outro lado.

**O passo se lê do documento.** A primeira versão tinha um estado de protocolo
por cliente ("já revelei?", "já acordamos?"), e isso são duas memórias para uma
verdade só: basta um snapshot fora de ordem para um achar que a partida começou
e o outro ainda esperar. `situacaoDoAcordo(sala)` responde a pergunta a partir
dos campos, e o mesmo efeito serve aos dois lados — o host se reconhece por ter
a semente em mãos, não por um `if (souOHost)`. O único estado local é
`jaRevelou`, e ele não decide nada: só impede que a mesma revelação seja escrita
várias vezes enquanto a primeira não volta.

### A armadilha que fica

**Nem toda trapaça é um valor inválido.** A validação de snapshot procura
estado impossível, e por isso não vê a escolha feita dentro do possível. Quando
uma informação do jogo nasce de sorteio, a pergunta não é "este valor é
plausível?" e sim **"quem sorteou?"** — e se a resposta for "um dos dois
jogadores", não há verificação que conserte.

E o limite honesto: no passo 3 o host pode simplesmente **calar**. Ele já viu a
metade do guest, então sabe que partida sairia, e se não gostar fecha a aba.
Entre dois clientes isso não tem conserto — quem arbitra abandono é um terceiro,
e terceiro é servidor. O que dá para fazer, e é o que a sala faz, é não deixar
isso parecer defeito: sem revelação não há partida, e a tela diz que está
esperando o host.

---

## O PvP que nunca funcionou, e o teste que faltava (Fase 7.16)

### O sintoma: nenhum

O PvP tinha sala, código de 6 letras, tela de espera, sincronização por
`onSnapshot`, validação de snapshot e regras de segurança testadas no emulador.
Tudo isso existia e estava certo. E **nenhuma jogada jamais chegou ao
adversário**, porque toda escrita era recusada:

```
FirebaseError: Function updateDoc() called with invalid data.
Unsupported field value: undefined (found in field gameState.winner)
```

`syncAction` montava `winner: fullState.winner ?? undefined`. O `??` estava ali
para normalizar `null` em `undefined` — e o Firestore **não aceita
`undefined` em campo nenhum**, e não ignora o campo: recusa o `updateDoc`
inteiro. Uma partida inteira de jogadas perdidas por causa de um campo que, na
imensa maioria dos turnos, não tem valor nenhum para dar.

O erro aparecia. Em um lugar só: o `console.error` de quem estava jogando,
entre outros ruídos, e nunca na tela. Para o adversário, o jogo simplesmente
não acontecia.

### Por que nenhum teste pegou

Havia duas suítes, e o defeito morava exatamente no vão entre elas:

- `npm run test:rules` roda contra o emulador do Firestore — **sem cliente**.
  Ele escreve documentos à mão, então nunca montou um `GameState` com um campo
  opcional indefinido.
- `npm test` roda o cliente em jsdom — **sem Firestore**. `pvpSync` tem testes,
  `useMultiplayer` tem o caminho de decisão coberto, e nada disso chega a
  serializar nada.

Ou seja: duas redes bem construídas, e um buraco do tamanho exato do defeito
entre as duas. Não foi azar — foi geometria.

### O conserto, e o conserto do conserto

O conserto imediato é `semIndefinidos`, em `firebase/paraFirestore.ts`. E ele é
**recursivo de propósito**: `winner` era só o primeiro a estourar.
`lastActionVfx` é opcional, `efeitoAtivo` é opcional, e cada campo opcional
novo do `GameState` seria a mesma escrita recusada outra vez — descoberta meses
depois, quando aquele campo ficasse indefinido pela primeira vez. Limpar na
saída resolve a classe, não o caso.

O conserto que importa mais é `npm run pvp`: os emuladores do Firebase
(Firestore **e** Auth), dois navegadores de verdade, dois contextos separados —
e portanto dois logins anônimos diferentes, porque o host não pode ser o guest.
O script cria a sala, lê o código da tela, entra pelo código, espera o acordo de
semente fechar, confere que as duas partidas nasceram da mesma semente (mão,
baralho e peças de ambos os lados), joga do lado do host, passa o turno, joga do
lado do guest, e confere que os dois tabuleiros continuam iguais. Com as
MESMAS regras que vão para produção.

Duas coisas que esse script ensinou sobre o próprio jogo, de quebra:

- **A aba e o botão têm o mesmo rótulo.** `CREATE ROOM` é a aba e é o botão, e a
  aba já está selecionada — clicar nela é um no-op silencioso. A primeira versão
  do teste ficou esperando um código que nunca viria.
- **A peça é `pointer-events-none`.** Quem recebe clique é o tile embaixo dela,
  então `locator.click()` numa peça fica eternamente "retrying": o Playwright vê
  o polígono do tile interceptando e conclui que a página não está pronta. O
  jeito certo é clicar por coordenada, que é o que o dedo faz — a mesma
  armadilha que `npm run cliques` existe para cobrar, vista do outro lado.

### A armadilha que fica

**Duas suítes que não se tocam deixam um buraco com a forma do vão entre
elas.** "Testado contra o emulador" e "testado no cliente" somavam a impressão
de cobertura sem cobrir a única coisa que o usuário faz: usar o cliente contra o
servidor. Quando uma funcionalidade atravessa uma fronteira — rede,
serialização, processo, navegador —, **a fronteira precisa de teste próprio**,
porque nenhum dos dois lados a enxerga.

E o corolário: **erro que só vai para o console é erro que não existe.** Este
ficou invisível não por ser silencioso, mas por ser silencioso *para quem
precisava saber*. Quem jogava via um `console.error`; quem esperava a jogada não
via nada. Hoje a sala diz o motivo em palavras (§4, "o PvP diz por que não dá"),
e o motivo também vai para o console — nessa ordem.

---

## O `localhost` que não é o mesmo em toda máquina (Fase 7.17)

O `npm run pvp` entrou no CI e **falhou na primeira execução**, com uma frase
que não ensinava nada: *"o preview não subiu em 30s"*.

A montagem toda tinha dado certo — `npm ci`, o Playwright instalado fora da
árvore, o Chromium baixado, o build de emulador pronto em 348 ms. O que não
subiu foi o servidor de pré-visualização. E ele subia aqui, todas as vezes.

O `subirPreview` fazia duas coisas e errava as duas:

```js
spawn('npm', ['run','preview','--workspace','client','--','--port','4173'], {
  stdio: ['ignore', 'pipe', 'pipe'],   // canalizado, e NUNCA lido
});
// ...
const r = await fetch('http://127.0.0.1:4173/');
```

**Primeiro: `localhost` não quer dizer a mesma coisa em toda máquina.** Sem
`--host`, o Vite escuta em `localhost`, e quem resolve esse nome é o sistema.
No runner do GitHub, que tem IPv6, ele vira `::1`; no contêiner em que o script
foi escrito, que **não** tem (o emulador do Firestore avisa isso toda vez:
`EAFNOSUPPORT ::1:8080`), vira `127.0.0.1`. O `fetch` procurava num endereço
cravado. Numa das duas máquinas, quem sobe e quem procura falavam de lugares
diferentes — e o teste passava aqui exatamente porque aqui o IPv6 não existe.

É a mesma família de erro do giro do tabuleiro (Fase 7.10): a letra não mudou,
mudou o que ela significa na outra máquina.

**Segundo, e pior: a saída do filho era canalizada e jogada fora.** `stdio:
'pipe'` sem ninguém lendo o cano. O Vite imprime o endereço em que escuta na
primeira linha — a resposta estava sendo escrita e descartada no mesmo
instante. Foi preciso baixar o log do CI para descobrir que no log do CI não
havia nada: **zero** linhas do preview em 517. Diagnóstico que depende de
adivinhar não é diagnóstico.

Cano canalizado e não lido tem ainda um terceiro defeito, latente: quando o
buffer do sistema enche (64 kB), o filho **trava** escrevendo. Não foi o caso
aqui, mas é o mesmo descuido esperando um processo mais falante.

Consertado nos três pontos:

- `--host 127.0.0.1` no `spawn`: o endereço passa a ser dito, não inferido, e
  os dois lados concordam em qualquer máquina;
- `stdout` e `stderr` acumulados e **impressos na mensagem de erro**, que agora
  diz onde procurou, com que código o filho saiu e o que ele chegou a falar;
- a espera sai de 30s para 60s e **desiste cedo se o processo morreu** — runner
  frio é mais lento que esta máquina, e espera curta demais vira falha
  intermitente, que é pior que falha porque não ensina.

A lição que fica: **teste que só roda numa máquina está testando a máquina
junto.** Foi para isso que ele entrou no CI — e ele provou o próprio valor na
primeira execução, encontrando um defeito do próprio teste.

---

## Plano de Lançamento: saída no `pagehide` × retomada no F5, Turno 1 sem `gameState`, e `apple-touch-icon` em branco

Quatro bloqueios de lançamento entraram juntos (`Plano_Lancamento.md`, tarefas C,
A, B e D), e três armadilhas apareceram no cruzamento entre eles:

1. **Dar F5 dispara `pagehide` com `persisted === false` — o mesmo evento de
   fechar a aba.** Sem limpar `{ saiu: null }` quando o jogador reconecta na
   mesma sala (`limparSaida` em `firebase/firestore.ts`), o aviso de *"o
   adversário saiu"* ficava preso para sempre na tela do outro depois de um
   simples recarregamento. A regra pura `decidirRetomadaDePvp` devolve
   `limparSaiu: sala.saiu === papel` e o arranque limpa uma única vez.
2. **No Turno 1 antes da primeira jogada, `lobby.gameState` ainda é `null`.**
   Como os dois clientes montam o tabuleiro inicial localmente pela semente do
   commit-reveal, o documento só recebe `gameState` na primeira ação do P1. Uma
   retomada que só aceitasse `gameState != null` descartaria uma partida viva no
   Turno 1 como *"partida não começou"*. A regra pura agora separa
   `retomarPorAcordo` (ambas as metades presentes) e `aguardarAcordo` (host com
   a própria metade salva em `hexum-semente-<lobbyId>` ou guest esperando a
   revelação) — e o `LobbyPage` respeita a flag efêmera `retomandoAcordo` em vez
   de chamar `clearLobbySession()` incondicionalmente ao montar.
3. **`winReason` não era sincronizado no PvP.** `useMultiplayer.ts` enviava e
   recebia `winner`, mas omitia `winReason`, e `GameOverUI.tsx` caía no texto
   padrão (*"O Rei inimigo caiu"*) para qualquer motivo fora de
   `deckout`/`timeout`/`surrender`. Sincronizar `winReason` (via `semIndefinidos`)
   e cobrir `'abandon'` em `GameOverUI.tsx` fechou o ciclo.
4. **Percentual em CSS Grid no Chrome headless colapsou o `apple-touch-icon`.**
   Na geração de `public/apple-touch-icon.png` (180×180), `svg { width: 82%;
   height: 82% }` dentro de `display: grid` sem dimensões em pixels produziu um
   PNG 180×180 totalmente liso, sem a coroa — o teste de dimensão passaria sem
   reclamar se não tivéssemos olhado a imagem gerada. Fixar largura/altura em
   pixels (`Math.round(lado * 0.82)px`) no `htmlIconeQuadrado` de
   `client/scripts/marca.mjs` resolveu de vez.

## A cunha na ponta era um corredor (Fase 7.19)

### O sintoma

Nenhum. Nenhum erro, nenhum teste vermelho, nenhum log — e, desta vez, nem
mesmo "não dá vontade de jogar". A formação da 7.11 estava **certa na forma** e
tinha teste trancando cada parte dela: Rei atrás, um Lanceiro em cada diagonal,
a casa da coluna vazia no meio, o p2 sendo o p1 girado. Seis testes, todos
verdes.

O que ninguém tinha olhado é onde a cunha morava.

### O que a geometria dizia, e o teste anotava sem reclamar

O Rei nascia em `(0,3)` — a PONTA, a casa que se sobressai na base do
tabuleiro. Ela tem **três** vizinhas dentro do tabuleiro, e isso foi anunciado
na 7.11 como a virtude do lugar: três vizinhas é exatamente o tamanho da cunha,
duas de canto para os Lanceiros e a do meio livre.

Só que "a do meio livre" é singular, e o teste dizia isso em voz alta:

```ts
// A ponta tem três vizinhas e os Lanceiros ocupam duas: resta a do meio.
// Se um dia a formação sair da ponta isto vira ">= 1" — o que não pode
// é chegar a ZERO, porque aí o Rei abre a partida sem poder invocar.
expect(livres).toHaveLength(1);
```

Aquele comentário já sabia. Ele tratou o 1 como um detalhe de implementação a
ser afrouxado um dia, quando o 1 **era a regra de abertura inteira**:

- toda partida abria igual, porque só havia uma casa onde pôr a primeira peça;
- o Rei não tinha para onde recuar — atrás dele era fora do tabuleiro;
- e bastava o adversário ocupar aquela casa para o Rei abrir o turno **sem
  poder invocar nada**, com mana no bolso e a mão cheia.

Nada disso é bug no sentido de "o código faz o que não devia". O código fazia
exatamente o que estava escrito. O defeito morava na escolha, e a escolha tinha
sido documentada como acerto.

### A correção

A cunha inteira, uma casa para dentro. A FORMA não muda:

```
       0,1          ← a casa da COLUNA, vazia: por onde a cunha avança
 -1,2       1,1     ← as duas diagonais da FRENTE
       0,2          ← o Rei
       0,3          ← a PONTA, vazia: o chão atrás dele
```

No p1 isso continua lendo ↖ e ↗; no p2, a coordenada negada (`0,-2` com `1,-2`
e `-1,-1`), continua lendo ↙ e ↘. Dos seis testes da cunha, **quatro passaram
sem tocar numa linha** — as diagonais, a coluna livre no meio, o giro de 180° e
"tudo dentro do tabuleiro". Isso não é sorte: é a prova de que o teste estava
travando a forma e não as coordenadas, que era justamente o que a 7.11 tinha se
proposto a fazer.

Os dois que caíram são os dois que falavam do LUGAR, e os dois agora cobram o
lugar novo: o Rei a 2 do centro (não a 3), com a ponta existindo, vazia e com
três vizinhas atrás dele; e **quatro** casas de invocação em vez de uma, das
quais duas na coluna — a da frente, por onde a cunha avança, e a ponta, para
onde o Rei recua.

### A armadilha que fica

**Comentário que prevê a própria mudança não é rede — é uma anotação.** Aquele
`">= 1"` ficou escrito por oito fases e não fez nada acontecer, porque ninguém
lê um comentário procurando trabalho. O que faz acontecer é o teste falhar, e o
teste passava.

A pergunta que teria pego isto em 2 minutos não é sobre código: **quantas
escolhas o jogador tem no primeiro turno?** Nenhuma suíte responde a isso
sozinha, porque não é uma asserção — é uma medida. Vale fazê-la em voz alta
sempre que uma peça muda de casa.

### O que NÃO foi medido

O efeito no equilíbrio. A formação é simétrica, então a vantagem residual de
quem joga primeiro (§7.6 do `CLAUDE.md`) não deveria mudar, e as 60 partidas de
auto-jogo da suíte continuam terminando — mas ninguém rodou a tabela de
vitórias antes e depois. Quando rodar, ela vai para a `Auditoria.md`.

## A busca cortava a própria troca de lado (Fase 7.20)

O relato foi: *"depois que mudamos a posição dos hexágonos a IA que joga ficou
mais fraca, me parece"*. A medição não confirmou a queda de força — e achou
outra coisa, pior.

### O que a medição disse, e o que ela NÃO disse

Quatro comparações entre a formação antiga (Rei em `0,3`) e a nova (`0,2`), no
mesmo motor, alternando quem começa:

| medida | ANTIGA | NOVA |
| --- | --- | --- |
| profundidade 4 contra profundidade 2 | 5/10 | 7/10 |
| IA contra um adversário que corre para o Rei | 9/10 | 8/10 |
| turnos cortados pelo teto de 15s do cliente | 0% | 0% |
| turnos por partida | 15,3 | 13,4 |
| **decisões com o próprio Rei sob ataque** | **0,89/turno** | **1,58/turno** |
| **ameaças resolvíveis que a IA ignorou** | **63%** | **74%** |

Força de busca: igual ou melhor. Orçamento do cliente: nunca estourado. O que
mudou de verdade foi o TIPO de posição — na ponta o Rei tinha 3 vizinhas e 1
via de aproximação livre; fora dela tem 6 e 4. A partida ficou ~15% mais curta
e a IA passou a jogar sob ataque quase o dobro das vezes. A sensação do jogador
é real; a causa não é a busca ter piorado, é a geometria ter parado de esconder
um defeito que já existia.

### O defeito

`scoreAction` devolve **0** para `END_TURN` — o menor valor da tabela inteira —
e o nó interno de `search` corta em `INNER_BREADTH = 12` **depois** de ordenar.
Então, em toda posição com 13 ou mais ações legais, a única ação que passa a vez
era descartada: a busca explorava só o encadeamento de ações do próprio jogador
e **nunca chegava à resposta do adversário**. Medido em **38% das posições** de
uma partida inteira — e nas duas formações, 39% e 37%.

É literalmente o mesmo gênero de falha que a auditoria já tinha registrado neste
arquivo (a busca que não trocava de lado e por isso achava toda jogada
vencedora), só que por **poda** em vez de por geração. E explica o número que
mais salta acima: em 2 de cada 5 nós a IA não enxergava o golpe seguinte, então
não tinha como reagir a ameaça nenhuma.

### A correção, e o que ela rendeu

`search` reinsere `END_TURN` quando o corte a descarta. Uma ação a mais na
lista, nos nós em que ela foi podada.

| | ANTIGA | NOVA |
| --- | --- | --- |
| corrigida × original (24 partidas) | **16 × 8** | 11 × 13 |
| corrigida × original (40 partidas) | — | 19 × 21 |

Ganho claro na formação antiga, neutro na nova, nunca prejudicial. Ela vale por
corretude mesmo onde não aparece no placar: uma busca adversarial que não vê o
adversário em 38% dos nós está errada, ganhando ou perdendo.

### A correção que foi MEDIDA E DESCARTADA

A hipótese seguinte era boa no papel e **errada na prática**. A eval cobrava
`THREAT_WEIGHT * (3 - d)` pela ameaça ao próprio Rei — 640 para um inimigo
encostado, e um Clérigo de ataque 0 custando o mesmo que um Cavaleiro de ataque
3 —, enquanto dano no Rei inimigo vale `KING_DAMAGE_WEIGHT = 6000` por fração
de HP. Pior: `countFreedom` ao redor do próprio Rei só SOMAVA, então sair da
ponta (1 via) para o aberto (4 vias) **pontuava melhor**, ao contrário do que a
medição mostra.

Reprecificar a ameaça pela letalidade do vizinho e cobrar pelas vias abertas
passou nos testes, parecia mais correto, e **piorou a IA**: de 16 × 8 para
**10 × 14** na formação antiga. Provavelmente deixa a IA tímida — e as vias
abertas ao redor do Rei são as mesmas casas de invocação dele, então tapá-las
é se enterrar. Foi revertida.

### A armadilha que fica

**Ordenação de jogadas é corretude, e o que pontua ZERO pode ser a jogada mais
importante da lista.** `END_TURN` não "vale" nada por si — ela é o que torna a
busca adversarial. Qualquer corte por largura precisa de uma lista de ações
inegociáveis, não só de uma boa ordenação.

E: **teoria boa não é medição.** A mudança na eval era mais defensável que a
reinserção do END_TURN, tinha teste, e teria entrado se o critério fosse
"parece certo". O placar cara a cara é o que decide.

### O que NÃO foi medido

Por que o ganho some na formação nova. A taxa de poda do `END_TURN` é
praticamente a mesma nas duas (39% × 37%), então não é isso. A hipótese não
testada é que a partida mais curta e mais forçada dá menos espaço para a
vantagem de busca se acumular.

Também não foi medido o apinhamento da ABERTURA: na formação nova o Rei tem 4
casas de invocação em vez de 1, então cada carta de unidade gera 4 ações em vez
de 1, e todas com a MESMA nota em `scoreAction` (que não olha o destino). Na
medição do primeiro turno isso derrubou de 10,3 para 6,2 os movimentos que
sobrevivem ao corte interno. Ao longo da partida inteira o efeito não se
sustentou, então não virou correção — mas é o próximo lugar para olhar.

---

## O Salto que somava com a marcha (Fase 7.21)

**A regra na §4:** *O SALTO DO ASSASSINO TAMBÉM É O TURNO INTEIRO.*

### O que estava errado

A Investida do Cavaleiro já era exclusiva desde a 7.10, e a razão estava
escrita no próprio redutor: *"Sem isto o Cavaleiro andava as duas casas do L e
AINDA investia três, que é alcance 5 numa rodada."* O conserto da época foi
feito certo — virou dado na behavior (`especialConsomeOTurno`), não um `if` de
classe no redutor.

E parou aí. A flag entrou em UMA behavior.

O Assassino tem a mesma forma de habilidade: o Deslocamento Etéreo é especial
de `validateMove` **e** de `validateAttack` — ele anda e bate. Sem a flag, as
duas checagens de turno inteiro em `moveTo` e `attack` simplesmente não o
olhavam, e o Salto **somava** ao turno normal.

### Como apareceu

Não apareceu. Ninguém reclamou, nenhum teste falhou, e o jogo não deu sinal:
a peça fazia o que o código mandava. O que havia era uma assimetria entre o
texto das duas cartas, visível só a quem lesse as duas lado a lado:

| | Investida de Ferro | Deslocamento Etéreo |
| --- | --- | --- |
| Mana | 3 | 3 |
| Recarga | 2 ciclos | 2 ciclos |
| Dano bônus | +2 | +2 |
| Desloca | sim | sim |
| **Custa o turno** | **"Custa o turno inteiro"** | *(nada)* |

A pergunta que achou o defeito foi do dono do projeto, olhando o jogo: *"ele
pode mover e aplicar o salto? Em tese deve ser proibido igual a investida do
cavaleiro."*

### O que foi medido

Um teste temporário, rodado antes de qualquer correção, encadeou a sequência
inteira a partir de `(-1,0)`:

```
anda 1 casa  →  (0,0)      canMove vira false, canAttack continua TRUE
salta 2 na diagonal, alvo em (1,1)
DANO do Salto: 4 | a peca se reposicionou? true | posicao final: (2,0)
```

**3 casas de deslocamento, 4 de dano e um Sangramento, numa rodada só.** A
Investida, que faz estritamente menos — anda em reta até 3 e bate com +2, sem
reposicionar depois —, custava o turno inteiro desde a 7.10.

### A correção

Uma linha: `especialConsomeOTurno: true` em `AssassinoBehavior`. O mecanismo
em `gameEngine.ts` já era genérico nos quatro pontos (l.601 e 635 em `moveTo`,
728 e 781 em `attack`) e já conhecia o custo de 3 de mana do Assassino — só
nunca tinha sido chamado para ele.

Mais o texto da carta, nos dois idiomas, com a mesma frase do Cavaleiro.

### A rede

`movimentoDasPecas.test.ts` ganhou o bloco `Deslocamento Etéreo: ou anda e
ataca, ou salta`, espelhando os cinco casos que já travavam a Investida: quem
já andou não salta, quem já atacou não salta, o Salto consome os dois, o Salto
que ATACA também consome o movimento, e quem não fez nada salta normalmente.

### A lição

**O conserto de uma peça não é o conserto da regra.** A 7.10 acertou em pôr a
exclusividade como DADO em vez de `if` de classe — era exatamente a forma
certa. Mas dado só vale onde é declarado, e declarar em uma behavior não
declara nas outras: a generalidade do mecanismo não varreu, sozinha, quem mais
precisava dele.

A pergunta que fecha esse buraco é curta, e vale para a próxima habilidade que
entrar: **ela desloca E ataca?** Se sim, leva a flag. Hoje são duas peças; a
terceira vai nascer com a mesma pergunta pendurada.
