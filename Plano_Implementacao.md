# Plano de Implementação Hexum (Foco: MVP Contra a Máquina)

Este plano divide a produção do jogo em etapas concretas e validadas passo-a-passo. O objetivo central é **alcançar a diversão e testar as regras o mais rápido possível**. Por isso, atacaremos primeiro a criação de uma inteligência artificial (Bot) simples rodando no navegador, deixando o servidor Multiplayer complexo (Node.js/Supabase) pré-preparado na arquitetura, mas implementado apenas na fase final de escala.

## Fase 1: A Fundação e o Motor Isomórfico (O "Cérebro" do Jogo)

Antes de desenhar qualquer tela, precisamos que as regras do tabuleiro existam matematicamente em `TypeScript`.

- [x] Instanciar o Monorepo com a pasta `shared` (onde a lógica de tabuleiro mora) e `client`. A pasta `server` fica para o futuro.
- [x] Criar a calculadora Hexagonal (`HexMath`): Programar a base de Coordenadas (q, r, s) para validar vizinhos, linhas de visão e alcances de ataque.
- [x] Definir os `Types` e Modelos de Cartas (`Unit`, `Spell`, `Artifact`), estipulados no GDD (Rei, Mago, Clérigo).
- [x] Definir as regras Puras de Estado (`GameState` e `Reducers`): Criar os comandos centrais puros `playCard()`, `moveTo()`, e `attack()`, responsáveis por validar ações baseadas na mana.

> **Meta da Fase 1:** Você pode rodar testes unitários no terminal que simulam uma partida invisível, comprovando que "O cavaleiro pode andar 3 casas e gastar 3 manas". (CONCLUÍDA)

---

## Fase 2: Renderização Visual do Tabuleiro (React + Vite)

Dando vida aos números usando React e Matemática UI.

- [x] *Setup Frontend:* Iniciar Vite (React + TS) e Tailwind CSS.
- [x] Construir Rota de "Partida Local" (sem backend de rede ainda).
- [x] Renderizar `HexBoard`: Componente que desenha o chão de ladrilhos da arena baseados nos cálculos de offsets `(x, y)` projetados do `(q, r, s)`.
- [x] Renderizar `Units`: Exibir Peças sobrepostas com os ícones de Cartas e componentes flutuantes de Vida/Mana.
- [x] Entradas do Jogador (Clicks): Fazer os hexágonos brilharem quando houver cliques, desenhando trilhas lógicas de caminho e executando a função `moveTo` que re-desenha a interface (Zustand Reactivity).

---

## Fase 3: Efeitos das Classes, Combate e Turnos (Loop Fundamental)

Aqui o jogo entra na forma "Jogável".

- [x] UI de Batalha: Adicionar a Mão de Cartas inferior, botão de "Passar Turno" e Medidores Globais de P1/P2.
- [x] Resolução de Dano: Função de atacar, subtrair HP, ativar "Animações" com o framer-motion como "Pulo Frontal" rápido e checar se o Rei Morreu (Condição de Vitória).
- [x] Mecânicas Exclusivas:
    - *Ataque Linear do Lanceiro e Arqueiro:* Limitar zonas de alcance direcional.
    - *Ataque Splash do Mago (Explosão Rúnica):* Distribuir danos num raio em blocos visuais vermelhos.
    - *Cura e Auras (Clérigo/Rei).*
- [x] Pipeline de Status: Criar *DoT* como Envenenamento e Queimadura no início dos turnos.

> **Meta da Fase 3:** Você pode abrir 2 abas (ou usar o mesmo mouse) para jogar Ouro Vs Prata na sua máquina, garantindo que o feitiço ou ataque X causou Y de dano.

---

## Fase 4: IA Estratégica (Oponente "Inteligente")

A máquina oponente simula jogadas reais e escolhe a ação por busca adversarial.

- [x] `evaluateState`: heurística que dá nota ao tabuleiro (material por classe e HP, pressão sobre o Rei inimigo, ameaça ao próprio Rei, economia de mana, influência posicional). **Soma-zero**, requisito da poda alfa-beta.
- [x] `getBestAction`: alfa-beta com aprofundamento iterativo, tabela de transposição e orçamento de tempo. A ação `END_TURN` é o que faz a busca trocar de lado.
- [x] Hook `useBot`: dispara o turno da IA quando a vez passa para o p2 (a execução mora em `gameStore.runAiTurn`, com guard único).
- [x] Visualização de "Pensamento": delay entre as ações da IA para o jogador acompanhar.

> **Meta da Fase 4:** ATINGIDA. `shared/src/selfPlay.test.ts` conduz uma partida IA vs IA completa; `aiEngine.test.ts` cobre o mate em 1 e a simetria da avaliação.

---

## Fase 5: Transição Multiplayer

Implementada sobre **Firebase** (Auth anônima + Firestore) em vez do par Node.js + Socket.io previsto originalmente — decisão tomada para chegar ao PvP jogável sem manter infraestrutura própria.

- [x] Sala PvP por código, com índice `lobbyCodes/{CODE}` e ocupação de vaga transacional.
- [x] Sincronização em tempo real do `GameState` via `onSnapshot`.
- [x] Identidade de jogador sem tela de login (Auth anônima), com `VITE_AUTH_MODE=firebase` para ligar contas de verdade.
- [x] `firestore.rules` versionadas: só os participantes leem a sala, só o dono escreve no próprio perfil.
- [x] Validação do snapshot recebido (`hooks/pvpSync.ts`): recusa escrita fora do turno do remetente e estado que volta no tempo.
- [x] Regras de segurança testadas no emulador (`npm run test:rules`), sem credenciais e dentro do CI.
- [x] Preparação para o servidor: `redactStateFor` (visão pública do estado) e build CommonJS do `shared/` para consumo em Node.
- [ ] **Servidor autoritativo** (Cloud Functions): resolver as jogadas fora do cliente. É o que falta para (a) esconder a mão e o baralho do adversário, (b) impedir que um cliente escreva qualquer `GameState` e (c) tornar o ranking confiável. **Depende do plano Blaze.**
- [ ] Histórico/ranking gravados pelo servidor (`saveMatchResult` hoje só escreve o placar do próprio jogador).
- [ ] Deck building persistente e matchmaking.

---

## Fase 6: Dívidas em aberto

- [x] **Regra de fim por baralho:** derrota por baralho vazio implementada — quem precisa comprar e não tem carta perde, e a tela de fim de jogo informa o motivo (`winReason`). Uma partida sem abate de Rei termina por volta do turno 35.
- [x] **Limite de tamanho de mão:** 5 cartas na virada do turno; o excedente é descartado pelo próprio jogador (fase `END_PHASE`), e a IA resolve o próprio descarte.
- [x] **Peso dos assets, metade:** `muralha_gelo.png` (6,4 MB) e as oito artes de unidade (~3 MB) saíram na Fase 7.0 e viraram glifo vetorial. `dist/`: 19 MB → 9,6 MB. O que sobrava era `hexum.png` (8,9 MB), que saiu na Fase 7.8 — `dist/` fechou em **0,98 MB** e a dívida 2 está encerrada.

---

## Fase 7: Identidade visual

A lógica está madura; agora o jogo precisa parecer um jogo. O estilo proposto, a
paleta com valores, as técnicas de desenho e os critérios de verificação estão
em [`Design_Visual.md`](./Design_Visual.md) — **leia antes de pegar qualquer
item desta fase**.

A ordem abaixo não é arbitrária: cada etapa só depende das anteriores, e cada
uma é entregável sozinha. Em particular, **superfície e sinal vêm antes das
peças**: são o que mais muda a percepção por menos desenho, e é desenhando a
peça sobre o fundo final que se descobre se ela funciona.

### 7.0 Terra arrasada · **FEITO**

- [x] Remover as oito artes raster de unidade, a Muralha de Gelo e o ícone de escudo.
- [x] Glifos vetoriais provisórios no lugar (`art/UnitGlyph.tsx`), recoloríveis por `currentColor` — a mesma peça serve aos dois jogadores.
- [x] Tokens visuais como fonte única (`art/tokens.ts`); gradientes de medalha e `--p1-hex`/`--p2-hex` passam a ler deles.
- [x] Interruptor de animação (`art/motion.ts`), desligado: framer-motion, CSS, Tailwind e SMIL, todos atrás dele. `prefers-reduced-motion` respeitado.
- [x] Carta na mão passa a mostrar **o mesmo glifo** da peça no tabuleiro.
- [x] 15 testes: toda classe desenha, nenhum glifo crava cor, nenhum raster de unidade volta, e desligar animação não muda uma regra.
- [x] Medido: `dist/` 19 → 9,6 MB; turno da IA 12–16s → 4,4s.

### 7.1 Tokens completos · **FEITO**

Nada muda de aparência; tudo passa a ter um lugar.

- [x] Estender `art/tokens.ts`: escala tipográfica (`TIPO`), espaçamento (`ESPACO`), elevação (`ELEVACAO`, `SOMBRA_PECA`), raio (`RAIO`) e o **chanfro de 30°** como função utilitária — `corteCss()` para o CSS e `pontosHexagonoChanfrado()` para o SVG, da mesma conta.
- [x] Espelhar em `:root`, e o `.cortado` do CSS recebe as duas pernas do corte de `aplicarTema()` — não há segundo número para manter igual.
- [x] Varredura de cor literal em `art/`, com teste de guarda que falha se um arquivo novo cravar cor. **A varredura de `board/` fica para a 7.3**: o que resta de literal lá é o sistema de sinal, que é justamente o que a 7.3 troca. O `client/` inteiro (painéis, menus, mão) entra na 7.6.

### 7.2 A superfície: fundo, tabuleiro e tile · **FEITO**

O maior ganho de percepção por menos desenho.

- [x] `background.jpg` saiu. Entrou `art/Fundo.tsx`: gradiente + vinheta + trama hexagonal vetorial, parada, nas cinco telas que usavam a foto.
- [x] Tabuleiro **claro** como padrão (`TEMA_PADRAO`), tema escuro preservado — e verificado no navegador como troca de variáveis em tempo de execução, sem recarregar e sem segundo caminho de código.
- [x] Tile com o corte na aresta (`CHANFRO_TILE`), faixa de luminosidade estreita e uma fonte de luz do alto à esquerda — o mesmo vetor no gradiente do tile, na sombra do tabuleiro e na sombra da peça.
- [x] Teste de tabuleiro cheio: 14 peças, badges, veneno, escudo, enjoo, realce de alcance e alvo hostil (`board/tabuleiroCheio.test.tsx`).
- [x] 27 testes novos ao todo; `dist/` 9,6 → 9,5 MB.

> Três coisas foram ajustadas depois de ver no navegador, não na prancheta: o
> fundo claro demais (não contrastava com o tile, que era o ponto), o chanfro
> do tile a 0,18 (virava vão largo e o tabuleiro deixava de ler como trama) e a
> trama na escala do tabuleiro (lia como um segundo tabuleiro atrás do
> primeiro).

### 7.3 O sistema de sinal · **FEITO**

Puro ganho de usabilidade; quase não é arte. Acabou sendo a etapa com mais
desenho da leva, por um motivo que só apareceu ao fazer — ver abaixo.

- [x] As nove cores de sinal viraram **latão + forma** (`art/sinal.ts`): seleção = aro de latão com o corte da casa ABERTO; movimento = ponto central + aresta acesa, acromáticos; invocação = aresta tracejada; cursor = aro tracejado fino.
- [x] Alvo deixou de ter cor própria: é a **mira**, quatro traços sobre os chanfros laterais, na cor do DONO do alvo. Vale também para casa ocupada que é alvo de carta — caso que antes não ganhava sinal nenhum no tile.
- [x] Marcador de estado saiu do tile e foi para o anel da peça, que passou a mostrar até três.
- [x] O par vermelho/verde sumiu do jogo inteiro: saíram os clarões de "atacável"/"alvo de apoio" do sprite, e com eles a prop `targetColor` e a lista de feitiços de apoio que existia só para escolher entre as duas cores.
- [x] Verificado em escala de cinza, no navegador: mira, seleção e alcance continuam todos distinguíveis sem matiz nenhum.
- [x] A varredura de cor literal chegou a `board/` e `units/`, com teste de guarda. Faltava ali o verde e o roxo do par de cor de jogador ANTIGO, vivos no aro do badge de atributo.

> **O que não estava previsto:** `BuffIcon` desenhava a letra **"b"** para os
> onze estados. Qual estado era vinha só da cor da aura no tile — veneno
> verde, queimadura laranja, atordoamento ciano. Tirar as auras sem desenhar
> os onze teria APAGADO a informação, não movido. Por isso a 7.3 inclui
> `art/BuffGlyph.tsx`, com doze glifos (os onze buffs mais o enjoo de
> invocação), e por isso ela é "latão + FORMA" e não só "menos cor".

> **O que o navegador desmentiu, de novo.** A mira foi desenhada um pouco
> para FORA da casa, e dois dos quatro traços sumiam: os tiles saem em ordem
> de mapa, então o realce de uma casa era pintado por cima pelo tile da
> seguinte. O `HexGrid` virou duas camadas — as 37 faces, depois todo o sinal
> — e a mira voltou para dentro da casa. Há teste para as duas coisas.
> E o teste de escala de cinza pegou um erro antes do navegador:
> `LATAO.claro` sobre o tile claro dá contraste 1,55, ou seja, a casa
> selecionada quase sumia. O latão do destaque passou a ser do TEMA (escuro no
> claro, claro no escuro).

### 7.4 As peças, uma por vez — FEITO

- [x] Folha de contato no repositório: **`npm run arte`**
      (`client/scripts/folhaDeContato.mjs`). Lê os glifos do CÓDIGO, por Vite
      em `middlewareMode` + `ssrLoadModule` — mesmo pipeline do app, sem
      segunda cópia dos caminhos. Escreve `client/arte/` (HTML + PNG), fora do
      git. Duas partes: a tabela por classe e a **fila de confusão**, que é a
      que decide — todas as peças lado a lado, sem rótulo, em silhueta.
- [x] Quatro glifos redesenhados, todos acusados pela folha: **Lanceiro**
      (era a flecha do Arqueiro em tamanho maior → arma de haste vertical com
      orelhas), **Assassino** (pentágono chapado → adaga na diagonal),
      **Estrutura** (caixa → muralha ameada) e **Cavaleiro** (frestas que
      sumiam → frestas como buraco). Rei, Arqueiro, Alquimista e Clérigo
      passaram; o Arqueiro só ganhou massa.
- [x] Oito silhuetas distintas a 20px, sem rótulo e sem cor.
- [x] O aro entalhado do p2: seis dentes nos ângulos do hexágono, em
      `art/aro.ts` + `art/AroEntalhado.tsx`. A Muralha, que não tem medalha,
      ganhou um **plinto** com os mesmos dentes. Verificado em
      `grayscale(1)` no navegador: p2 com rim serrilhado, p1 com rim liso.

> **A exceção do preto morreu.** A regra era "preto vale como entalhe interno,
> sempre com opacidade". A folha de contato mostrou o preço no primeiro
> render: mancha por cima só existe enquanto houver cor, então em silhueta o
> elmo virava uma pá, o capuz um pentágono e a muralha uma caixa. O vazio
> interno virou **buraco no próprio caminho** (`fillRule`) — sobrevive à
> silhueta e deixa o esmalte do dono aparecer por dentro do glifo. As duas
> isenções de `#000` nos testes foram fechadas.

> **A folha e o jogo medem coisas diferentes, e as duas contam.** O dente do
> aro foi de 0,12 (hexágono na folha) para 0,075 (nítido na folha, invisível
> no jogo: nascia dentro da aura borrada da peça) e parou em 0,11. É o mesmo
> gênero de erro que o `CLAUDE.md` §4 registra sobre medir no motor e não no
> cliente.

### 7.5 As cartas — **FEITO**

- [x] **21 glifos de carta** (`client/src/art/CardGlyph.tsx`, `cardGlyphMap.ts`): 10 artefatos e 11 feitiços. Eram a letra "f" para todo feitiço, a letra "a" para todo artefato e emoji com ids que já não existiam — vinte e uma cartas, três desenhos. `spl_muralha` desenha a Muralha de propósito: é a peça que a carta invoca.
- [x] Grade de carta (`Design_Visual.md` §6): custo em hexágono de latão, nome de uma linha com reticências, janela do glifo sobre o esmalte do dono, faixa de tipo, regra em até três linhas, stats no rodapé.
- [x] Tipo distinguido pelo **corte e pela faixa**, não por fundo colorido: unidade corta os quatro cantos (como o tile), artefato só os de baixo (objeto apoiado), feitiço só os de cima (vem do alto). A variante saiu de `corteCss(perna, cantos)`, nos tokens — não de um `clip-path` escrito no componente.
- [x] Um componente, três tamanhos (`ui/Carta.tsx`), nas três telas: mão, detalhe e construtor de baralho.
- [x] **Uma leitura de id de carta** (`ui/cartaDados.ts`). Eram três, e a do construtor indexava `UNIT_DESCRIPTIONS` por `unitId` quando o mapa é por classe: a descrição do herói vinha vazia desde que a tela existe.
- [x] ⚔ e ♥ viraram desenho (`art/Marca.tsx`), na mão, no detalhe e nas badges do tabuleiro. Emoji é fonte de terceiro: o de espadas cruzadas caía para um contorno fino e lia como um "x" solto ao lado do número.
- [x] Mortos na passagem: `UNIT_ART_COLORS` (oito temas de cor por classe), `ARTIFACT_ICONS`/`SPELL_ICONS` (emoji), `assets/icons/VectorIcons.tsx`. E `\\n` literal em quatro descrições de `cardLibrary.ts`, que saía como "\n" na tela.

### 7.6 HUD, menus e tipografia — **FEITO**

- [x] **Cinco primitivas, e as telas montadas sobre elas:** `ui/Painel.tsx`, `ui/Botao.tsx`, `ui/Abas.tsx`, `ui/Campo.tsx`, `ui/BotaoFlutuante.tsx`, mais `ui/Tipografia.tsx` (`Titulo`, `Rotulo`) e `ui/Girando.tsx`. Cada tela montava a sua: `bg-slate-900/95 border-white/10 rounded-2xl` aqui, `bg-black/40 rounded-xl` ali, `bg-[#0a0d12] rounded-3xl` acolá — catorze arquivos, nenhum cortado em 30°.
- [x] **A barra segmentada era a mesma escrita três vezes**, em três cores (âmbar na dificuldade, índigo no lobby, âmbar no login). Virou `Abas`. É a §3.2 do `CLAUDE.md` em forma de aparência.
- [x] **Fontes hospedadas no repositório** (`client/src/assets/fontes/`, OFL 1.1): Inter variável para texto, **Cinzel 700** para display. Sai o `@import` do Google Fonts — que o proxy do ambiente bloqueava e que era o único erro de console do projeto. Cinzel **não** serve para número nem nome de carta (minúscula dela é versalete, e o algarismo tem desenho de texto que estraga o relógio): por isso a display só sai por `Titulo` e `Rotulo`.
- [x] **O HUD dizia que o p1 era VERDE e o p2 ROXO** (`#0b622f`, `#602471`) enquanto o tabuleiro pintava azul e vermelho — dois pares de cor de jogador rodando ao mesmo tempo. Hoje o dono sai de `esmalteDe`, como a peça e a carta. O mesmo valia para o log de combate (`bg-blue-950`/`bg-red-950`) e para o Simulador (`bg-blue-600`/`bg-red-600`).
- [x] **A mana era azul** — a cor do p1, usada também para a mana do p2. Virou latão, no mesmo hexágono do custo da carta: mana é recurso, não é dono. E o relógio, que era azul/vermelho, virou texto de moldura mais latão na urgência, com o **pavio** do rodapé informando por comprimento.
- [x] **Vitória era esmeralda e derrota roxa** — um terceiro par de cor de jogador, e o roxo era o roxo antigo do p2. Hoje a vitória sai no esmalte de quem venceu e a derrota na pedra; 👑 e 💀 viraram o glifo do REI, com o **aro inteiro ou rompido** e o glifo de pé ou tombado. Forma, não matiz.
- [x] **O menu tinha seis famílias de cor** (índigo, esmeralda, âmbar, ardósia, roxo e o par de jogador) e oito emoji de navegação. Hoje há UM destaque — o latão da ação principal — e os ícones são `art/Icone.tsx`, vetor que obedece ao tema. A língua se diz por PT/EN: língua não é país.
- [x] Lobby, login, Como Jogar, atalhos, Simulador, construtor de baralho e os botões flutuantes, todos sobre `Painel`/`Botao`/`Abas`/`Campo`.
- [x] Token novo: **`VEU`** (o escurecimento de diálogo e o degradê da mão no celular). Eram seis valores à mão para dizer a mesma coisa.
- [x] **`ui/AuthModal.tsx` morreu**: era uma segunda tela de login, sem nenhuma referência desde que `LoginPage` existe — 218 linhas e 48 literais de cor esperando para divergir.
- [x] **Rede nova** (`client/src/ui/superficie.test.ts`): a varredura falha se um componente de `ui/` ou o `App` nomear cor. A ÚNICA isenção é o logotipo do Google, e ela é de princípio — marca de terceiro se reproduz nas cores da marca.
- [x] Três defeitos achados no navegador e corrigidos no mesmo passo: a fileira de mana desenhava sempre seis pontos e os bloqueados sumiam no tabuleiro (hoje desenha o teto); o selo de cópias cobria o fim do nome da carta no construtor; e `Esc` não fechava o painel de atalhos — a tecla que o próprio painel documenta.

> Fica para a 7.7 o que é de animação: `client/src/animations/` ainda tem ~110
> literais de cor, e redesenhar cada efeito é justamente o trabalho daquela
> fase. A varredura nova cobre `ui/` e o `App`; `animations/` entra quando os
> efeitos entrarem.

### 7.7 Animação, uma a uma — **FEITO**

- [x] **Uma fonte para o TEMPO** (`client/src/art/motion.ts`), como `tokens.ts` é para a aparência: `DURACAO`, `SUAVIZACAO` (três curvas), `ORCAMENTO` e o interruptor. O jogo tinha dezoito ritmos — a Investida levava 1,6s e o ataque simples 0,7s, sem que ninguém tivesse decidido isso.
- [x] **O orçamento é COBRADO por teste** (`art/motion.test.ts`), não prometido no documento: ataque ≤ 250ms, morte ≤ 400ms, feitiço ≤ 600ms, e as compostas têm que ser a soma das suas partes.
- [x] **Cinco primitivas no lugar de dezessete efeitos:** `Baque` (o anel de impacto), `Corte` (um componente, quatro traços: lâmina, haste, adaga, pesado), `Projetil`, `Conjuracao` (cinco variantes) e `VeuDeNevoa`. Saíram 17 arquivos — `SpearAnimation`, `MeteorAnimation`, `ShadowSlash`, `CleaveSlash`, `OverheadSlash`, `ArcaneExplosion`… — e com eles ~110 literais de cor.
- [x] **Uma camada só desenha tudo** (`animations/CamadaDeEfeitos.tsx`): eram quinze ramificações dentro do `HexMap`, cada uma lendo o seu campo do store.
- [x] **`ANIMACOES_LIGADAS = true`** — religado depois dos efeitos, não antes. Com ele religado o turno da IA mede **4,0–8,8s** de parede (era 12–16s com a coreografia antiga, ~4,4s com tudo desligado).
- [x] **`prefers-reduced-motion` nas duas metades:** a regra de `index.css` só alcança CSS, e nenhum efeito novo é CSS. `MotionConfig reducedMotion="user"` na raiz fecha a outra metade — há teste que cobra a fiação.
- [x] **Varredura de cor estendida a `animations/`** e teste novo que lê o `index.css` do disco e falha se o `@keyframes` de combate nomear cor. (O `?raw` do Vite devolve string VAZIA para `.css`; por isso o teste lê o arquivo, e por isso existe `client/tsconfig.test.json`, que é onde o tipo `node` pode entrar sem contaminar o app.)
- [x] **O que o olho pegou e nenhum teste pegaria**, medido em QUADRO CONGELADO no navegador (o SVG serializado no meio da animação, ver §9 do `Design_Visual.md`): o anel de impacto nascia DENTRO da medalha da peça e não aparecia; a flecha lia como poeira; e **o corpo não caía** — `quedaDeCorpo` existia e não era usado por ninguém, e quando passou a ser, o framer-motion escrevia `opacity="0"` como ATRIBUTO no SVG em vez de animar, porque `initial` só vale na montagem (hoje o grupo remonta por `key`).
- [x] Efeitos legíveis de fora: `data-efeito`, `data-variante` e `data-corpo` no nó, como já havia `data-casa`/`data-dono`/`data-realce`. O navegador é o árbitro desta fase inteira — ele precisa conseguir dizer o que apareceu na tela e quando.

### 7.8 O peso que sobra — **FEITO**

- [x] `hexum.png` (8,9 MB) virou lockup **vetorial** — e com ele morreu a dívida 2 inteira. `art/marcaCaminhos.ts` tem a geometria (campo, coroa, vazios), `art/Logotipo.tsx` tem a marca e o lockup, e menu e login leem dali. **Não sobrou raster nenhum em `client/src/assets/`** — e há teste que cobra zero (`art/arte.test.tsx`).
- [x] `dist/` **abaixo de 1 MB**: 9,6 MB → **981.489 bytes (0,98 MB)**. 8,9 MB saíram com o PNG; os últimos 94 kB saíram com o subconjunto **latino estendido** das duas fontes, que o jogo não usa (PT e EN cabem inteiros no latino básico — foi varrido no código).
- [x] Favicon e ícones de loja saindo do mesmo vetor: `npm run marca` escreve `public/favicon.svg` (705 bytes, contra os 9,5 kB do raio roxo de template que estava lá), e `npm run marca -- --loja` rasteriza os PNG de loja (1024/512/192/180/32/16) em `client/arte/loja/`, fora do git — ícone de loja é entregável de publicação, não asset do app.

Medido depois, no navegador: menu e login nos quatro tamanhos de tela, console limpo, `npm run cliques` verde nos quatro. O que a tela pegou e o teste não: `largura="100%"` no `Logotipo` apagava os cinco pontos de corte do Tailwind (estilo inline ganha de classe), e o lockup saía **maior no celular (358px) do que no desktop (300px)**. Corrigido: hoje 440 / 440 / 400 / 220.

> O que sobra no `dist/` não é mais arte: 351 kB são o Firebase, e ele vem no
> carregamento inicial (`modulepreload` no `index.html`) mesmo para quem só vai
> jogar contra a IA, offline. Carregá-lo sob demanda é o maior ganho de peso
> que ainda existe, e não é trabalho de identidade visual — fica anotado para
> depois da Fase 7.

### 7.8-A A animação como dado — **FEITO**

Fase curta, pedida antes da revisão manual dos efeitos: o que atrapalharia
refazer uma animação de cada vez.

- [x] **Um campo de efeito no lugar de quinze.** `activeProjectile`,
  `activeThrust`, `activeCleave`, `activeOverheadSlash`, `activeShadowSlash`,
  `activeArcaneExplosion`, `activeMeteor`, `activeTransfusion`,
  `activeAuraRunica`, `activeDivineBlessing`, `activeFuryPulse`,
  `activeMistImpact`, `activeWindTrail`, `activeEarthRoots` e
  `activeWallFormation` viraram `efeitoAtivo`. Cada um aparecia em CINCO
  lugares, e um deles era uma **lista de limpeza escrita à mão** com nove dos
  quinze: esquecer um ali deixava o efeito preso na tela para sempre, sem erro
  de tipo e sem erro de execução.
- [x] **O mapeamento virou dado** (`art/efeitoMap.ts`, ao lado de `glyphMap`
  e `cardGlyphMap`). A cadeia de oito `if (unitClass === …)` existia **duas
  vezes**, idêntica — uma para a jogada local e outra em `triggerRemoteVfx`,
  para repetir a jogada do adversário no PvP —, e o mapeamento de feitiço
  também, uma delas como nomes de campo do store **em texto**
  (`'spl_aurarunica': 'activeAuraRunica'`), onde errar uma letra não dava erro
  nenhum: o feitiço só não desenhava. Sete agendadores viraram um, e dois
  deles eram byte a byte o mesmo código.
- [x] **Todo prazo sai de `art/motion.ts`.** Os dez `animationDuration = 800`
  / `= 1000` do caminho dos feitiços e os dois `600` da cura não passavam pelo
  orçamento — o tabuleiro ficava travado 800–1000ms enquanto o desenho acabava
  em 520, e a cura segurava a classe CSS 300ms depois de o `@keyframes`
  terminar. As esperas que não são animação (auto-pass, gatilho da IA, saída
  de sala) viraram `RITMO`, no mesmo arquivo, fora do orçamento de propósito.
  Rede nova: varredura que falha se um `setTimeout` do app receber número
  cravado — e que conta parêntese em vez de casar regex, porque a primeira
  versão acusou seis prazos e três eram invenção dela.
- [x] **Câmera lenta** (`?lento=4`, ou `localStorage.hexumLento`), para olhar
  um efeito de 120ms no jogo de verdade em vez de no quadro congelado. Medido
  no navegador: o corte fica 120ms na tela em velocidade normal e 466ms com
  `?lento=4`. `DURACAO` não é multiplicada — a lente não mexe no orçamento.

Verificado no navegador, no Simulador: **as sete classes que atacam** desenham
o traço que o mapa manda (haste, projétil, adaga, pesado, lâmina, lâmina,
queda) e **os onze feitiços** desenham o que devem — o único sem desenho na
casa é o Chamado dos Reforços, que não toca o tabuleiro (põe um Lanceiro na
mão). Turno da IA em 4,0–4,5s, console limpo, `npm run cliques` verde nos
quatro tamanhos, 287 testes no cliente (eram 270).

> **O que a revisão vai encontrar, e que o mapa agora deixa à vista:** cinco
> cartas (aura, benção, fúria, névoa, passos) dividem o mesmo desenho de
> `bencao`, e Rei, Clérigo e Estrutura dividem a mesma `lamina`. Não é defeito
> novo — era assim antes, espalhado por cinco campos de store que renderizavam
> a mesma coisa. Separar qualquer um deles agora é trocar uma linha.

### 7.8-B A moldura no celular — **FEITO**

Quatro defeitos relatados jogando no telefone. Os três primeiros são a mesma
forma: a MESMA propriedade escrita em dois lugares, com um dos dois vencendo em
silêncio — sem erro de tipo, sem erro de lint, sem erro de console.

- [x] **O botão de ATALHOS aparecia no celular**, em cima da PRIMEIRA carta da
  mão, e comia o toque dela. Ele é de TECLADO e já pedia `hidden md:flex` — mas
  `BotaoFlutuante` escrevia `display` no `style`, e estilo inline ganha de
  classe. O `display` saiu para a classe, com base `flex`: numa folha do
  Tailwind `.hidden` vem depois de `.flex` e antes de `.inline-flex`, então com
  `inline-flex` o `hidden` continuava perdendo.
- [x] **A lupa cobria o topo da ÚLTIMA carta.** A coluna de botões flutuantes
  começava a 100px do fundo e a carta tem 131px de altura. Subiu para 156, com
  a conta em constante nomeada.
- [x] **O painel de detalhe nascia metade fora da tela**, por cima do HUD:
  `relative` e `fixed` na mesma lista de classes, vencia o `relative`, e aí
  `top-1/2 -translate-y-1/2` contava da posição estática. Medido antes: caixa
  em y = -132 de 263 de altura. Depois: y = 232 numa tela de 760, centrada.
  De quebra, a leitura de `innerWidth` ganhou ouvinte de `resize` — congelava
  no primeiro render, e girar o aparelho deixava o painel no modo errado.
- [x] **O log repetia a mesma linha.** Tocar quatro vezes numa carta cara
  enchia o painel de `Mana insuficiente.` idêntico, e no celular ele tem 160px:
  as cópias empurravam para fora da tela tudo o que tinha acabado de acontecer.
  Agora a repetição CONTA (`×6`). A recusa continua sendo dita — é a §3.5, o
  clique não pode ficar sem resposta.

**A rede:** `npm run cliques` passou a perguntar ao navegador, nos quatro
tamanhos de tela, se as cartas da mão recebem clique, além das 37 casas. A
carta é medida em quatro pontos, não só no centro: nos dois casos de cima o
centro passava e a borda não. Falha no código antigo, nomeando os dois
culpados. Mais seis testes de unidade (296 no cliente, eram 287+3).


### 7.8-C A seleção presa e a mão que não rolava — **FEITO**

Relatado jogando no celular: "selecionei o cavalo, não tinha mana, e depois
disso não consigo desselecionar nem escolher outra peça".

- [x] **A carta escolhida não tinha saída.** Com `selectedCard` em pé, TODO
  toque no tabuleiro virava tentativa de invocação; a mão se esconde no celular
  justamente quando há carta escolhida (para o tabuleiro aparecer), então não
  havia onde tocar para largá-la; e o toque fora das casas só limpava
  `selectedHex`. Agora: tocar fora das casas larga a carta também; a carta sem
  NENHUMA casa válida é largada depois da recusa (o motor continua dizendo o
  motivo, §3.5) e o toque seguinte já volta a selecionar peça; e o botão "ver a
  mão" desfaz a escolha antes de abrir, em vez de não fazer nada.
- [x] **A faixa da mão não rolava — transbordava.** `overflow-x-auto` não rola
  enquanto a faixa se dimensiona pelo conteúdo. Medido com quatro cartas numa
  tela de 390: faixa de 416px, `scrollWidth === clientWidth`, 13px para fora de
  cada lado. Com a mão cheia seriam 63px de cada lado, e a primeira e a última
  carta ficariam fora do alcance do dedo. Agora a faixa toma a largura da tela
  e rola de verdade, com esmaecido nas pontas dizendo que continua.
- [x] **O tabuleiro estava 45px abaixo do centro óptico** entre o HUD e a mão
  (143px de vão em cima contra 98 embaixo), porque a reserva de baixo era um
  `pb-24` solto e não a altura real da mão. Com a reserva certa e menos margem
  lateral: de 347×314 para 363×328, de 89% para 93% da largura da tela.
- [x] **O par de cor APOSENTADO ainda vivia no texto.** O log chamava o p2 de
  "Purple"/"Roxo" na invocação, na oferenda, na desistência, no fim por tempo e
  no fim por baralho vazio — enquanto o tabuleiro pinta vermelho desde a 7.0.
  Varredura nova (`ui/corDeJogador.test.ts`) reprova o par antigo em qualquer
  fonte de `shared/src` ou `client/src`.

**A rede:** `npm run cliques` passou a cobrar também que a faixa da mão CABE na
tela, e deixa de acusar carta que está só rolada para fora (essa está a um
arrasto, não coberta).

> **O que fica em aberto, e precisa de decisão:** o tabuleiro ocupa 93% da
> largura e 43% da ALTURA no celular, e isso é geometria — um tabuleiro
> hexagonal de raio 3 é mais largo do que alto, então sobra faixa cinza em cima
> e embaixo. Crescer mais exige mudar a orientação do hexágono no celular
> (ponta para cima em vez de lado), o que vira o tabuleiro de 347×314 para algo
> perto de 374×413. É mudança de desenho, não de margem.


### 7.8-D O tabuleiro em pé, o HUD centrado e o leque da mão — **FEITO**

Três relatos do celular, um deles medido nos dois sentidos antes de virar
qualquer coisa.

**A grade escolhe a orientação pela FORMA da caixa.** `orientacaoParaCaixa`
(`board/HexUtils.ts`) compara as duas projeções e devolve a que rende a casa
maior ali: topo chato no celular, bico para cima no desktop. Não é ponto de
corte por tela — é a conta de qual encosta mais tarde na borda que limita.
Medido: celular 390×760 passou de **363×328 para 367×406** px (43% → 53% da
altura, casa de 60 → 67 px, +28% de área); desktop 1280×800 ficou **igual**
(609×550), porque ali a grade em pé encolheria a casa de 49,5 para 44,9 px.
O hexágono da MARCA não acompanha: o padrão de `pontosHexagono*` segue bico
para cima, e há teste cobrando isso junto com o favicon.

**O meio do HUD virou coluna de grade** (`minmax(0,1fr) auto minmax(0,1fr)`).
Era uma fila com o botão de sair na frente, e o bloco do turno nascia 46 px à
direita do centro, com o painel do p2 vazando 7 px para fora da tela. Para o
conteúdo caber de verdade nas colunas laterais, no celular a medalha some e a
mana vira número ao lado de um ponto (seis pontos custavam 88 px por lado).
Medido a 390, 360 e 1280: centro do bloco exatamente no centro da tela, nada
transbordando, em todas as fases do turno.

**A mão virou leque.** Com quatro cartas a quarta ficava fora da tela; rolar
resolvia o transbordo mas escondia. Agora a caixa de cada carta encolhe e a
carta passa por cima da vizinha, como numa mão de verdade — a última não
encolhe, para a da ponta aparecer inteira. Medido a 390: 4 cartas expõem 86 px
cada, 5 expõem 65, 6 expõem 52, todas na tela e todas clicáveis.
`npm run cliques` aprendeu a diferença entre carta tapada pela vizinha (o
desenho) e carta tapada por painel (o defeito), e cobra 44 px de alvo exposto.

Testes: as duas projeções, a escolha de orientação por caixa, a família de
ângulos da casa nova, o padrão da marca intacto e a navegação por teclado nas
DUAS orientações. Suíte em 311 testes no cliente, 239 no motor.

### 7.8-E Uma grade só, a barra no rodapé e o menu que cabe — **FEITO**

A 7.8-D deixava a orientação do tabuleiro ser escolhida pela forma da tela.
Passou a ser UMA, de topo chato, por decisão de identidade: o tabuleiro é a
cara do jogo e tem que ser o mesmo em toda tela. O custo foi medido e quase
todo recuperado no `viewBox` e na reserva de baixo.

- **Topo chato em toda tela.** Saem `orientacaoParaCaixa`, o `ResizeObserver`
  do `HexMap`, o estado de orientação e as três tabelas por orientação do
  `HexGrid`; fica `GIRO_DO_TABULEIRO` e uma `hexToPixel`. Desktop 526×582
  (lado 48,0 contra 50,0 de antes), celular 367×406.
- **O detalhe da carta sai do meio do tabuleiro no celular.** Era 240×317 no
  centro-esquerda, e comia o clique das três casas de destino do Rei. Virou
  barra na faixa que a mão desocupa — 0 casas cobertas —, com a carta inteira
  a um toque.
- **O menu cabe, e quando não cabe ele rola.** A 360×640 o "Como jogar"
  ficava cortado e o feedback, fora da tela; a 390×760 o copyright encostava
  no "Como jogar" (2px). Agora fecha em 760px exatos a 390, e rola abaixo
  disso.

### 7.8-F O cursor acompanhando o tabuleiro — **FEITO**

O selo do cursor BLOQUEADO (PR #19) nascia de `pontosHexagono(9)`, que usa o
padrão da marca: um selo de bico para cima sobre uma casa de topo chato.
Passou a ler `GIRO_DO_TABULEIRO`, que mudou de `board/HexUtils.ts` para
`art/tokens.ts` — `art/` não importa de `board/`, e o giro é aparência. O
corte do selo anda junto, porque corre de vértice a vértice; das três
direções do topo chato só a horizontal lê como proibição a 28px.

### 7.8-G O painel que não pisca, e o feedback fora da partida — **FEITO**

Dois relatos de quem jogava no computador ("a carta fica aparecendo e sumindo"
e "não preciso ver a carta do inimigo, só cliquei nele para atacar") eram **um
defeito só**. Medido em três cliques: toda ação limpa `selectedHex`, o painel
apaga no instante em que tinha mais o que dizer, o vazio lê como "o clique não
pegou", e o clique seguinte no inimigo acende a carta DELE.

- `ultimoDetalhe` no store (vista pura, fora do `GameState` e do `persist`):
  guarda REFERÊNCIA da última peça ou carta escolhida, e o painel relê
  `boardUnits` — vida sempre a de agora, peça morta cai fora sozinha. As ações
  limpam com `set` direto e a memória sobrevive; os setters limpam, e é assim
  que o ✕ e o Escape continuam sendo a saída.
- O corte do detalhe foi de 768 (`md`) para 1024 (`lg`): a 780 a carta cobria
  duas casas e comia o clique delas. Medido: 0 casas cobertas a 1024/1120/1280.
- O "Feedback Beta" saiu da partida (escorregava 336px quando o painel abria
  na mesma coluna) e ficou só no menu, nos dois tamanhos de tela.

Dez testes novos; `npm run cliques` verde nas quatro telas.

### 7.8-H A proporção da carta, e o selo que se confundia com a mana — **FEITO**

Três relatos no construtor de baralho, e o terceiro era uma pergunta:
"já existe um padrão para as proporções?". Medido: **não existia**, e a mesma
carta tinha quatro proporções na mesma build — 1,42 na mão, 1,28 no detalhe,
1,15 no construtor do celular e **0,83 no do desktop**, que é uma carta
deitada que ninguém escolheu.

- `PROPORCAO_DA_CARTA = 1,4` (pôquer) em `art/tokens.ts`, como PISO de altura.
  Depois: 1,399–1,418 em todo lugar e em toda tela.
- `ui/cartaMedidas.ts`: as medidas saem do componente para dado puro, porque
  a grade de cartas precisa da largura de desenho. A coluna se mede pela
  carta (`auto-fill` + `minmax`), e não a carta pela coluna.
- A última linha da regra se apaga quando há mais texto — por máscara
  condicional (33/33 na sonda), porque alargar não resolve: 30/33 cortam a
  158px e 19/33 ainda cortam a 210px.
- O selo de cópias sai do latão e veste `moldura*`: latão é recurso, e mana é
  recurso; contagem de cópias é chrome do construtor. E veste o cinza do MEIO
  (`molduraTextoFraco`), não o escuro: o selo mora em `top:-6, right:-6`, quase
  todo FORA da carta, então quem o lê é a página — e `molduraAlta` sobre
  `moldura` dava quatro pontos de luminância. Agora dá 129, nos dois temas.

Nove testes novos.

### 7.20 A busca via o adversário de novo — **FEITO**

Relato: a IA pareceu mais fraca depois que a formação saiu da ponta. Medido, e
a queda de força **não se confirmou** (profundidade 4 × 2: 7/10 na nova contra
5/10 na antiga; contra um adversário que corre para o Rei: 8/10 × 9/10; nenhum
turno cortado pelo teto do cliente). O que mudou foi o tipo de posição: o Rei
fora da ponta joga sob ataque 1,58 vez por turno em vez de 0,89.

A medição achou outro defeito, maior e independente da formação: `scoreAction`
dá **0** a `END_TURN` e o nó interno corta em `INNER_BREADTH` depois de ordenar,
então em **38% das posições** a única ação que passa a vez era podada e a busca
nunca via o adversário responder. `search` passou a reinseri-la. Medido: 16 × 8
contra a versão anterior na formação antiga, 19 × 21 (neutro) na nova.

Uma segunda correção — reprecificar a ameaça ao próprio Rei na eval — foi
implementada, testada, **medida e descartada**: piorou de 16 × 8 para 10 × 14.
Registro completo em [`Armadilhas.md`](./Armadilhas.md).

Em aberto: o apinhamento da abertura (4 casas de invocação geram 4 ações com a
mesma nota, porque `scoreAction` não olha o destino da invocação).

### 7.19 A cunha sai da ponta — **FEITO**

A formação da 7.11 estava certa na FORMA e tinha seis testes trancando cada
parte dela. O que ninguém tinha olhado é onde ela morava: na PONTA, a casa que
se sobressai na base do tabuleiro, com três vizinhas só.

- **O Rei passa de `(0,3)` para `(0,2)`** (e de `(0,-3)` para `(0,-2)` no p2):
  uma casa para dentro, com a ponta vazia às costas dele.
- **Os Lanceiros acompanham**: `(-1,2)` e `(1,1)` no p1, `(1,-2)` e `(-1,-1)`
  no p2. As mesmas diagonais, o mesmo desenho — a casa da coluna segue vazia
  no meio dos dois, agora em `(0,1)`.
- **Consequência de jogo, que é o motivo da mudança:** na ponta o Rei tinha
  UMA casa de invocação. Uma casa só não é escolha, é corredor — toda partida
  abria igual, o Rei não tinha para onde recuar, e bastava o adversário ocupar
  aquela casa para ele abrir o turno sem poder invocar nada. Fora da ponta são
  seis vizinhas, duas ocupadas e **quatro livres**: a coluna da frente, a
  ponta atrás e as duas diagonais de trás.

Dos seis testes da cunha, **quatro passaram sem tocar numa linha** — a prova de
que a 7.11 estava travando a forma e não as coordenadas. Os dois que caíram são
os dois que falavam do lugar, e agora cobram o lugar novo. Conferido no
navegador, nos dois lados.

**Não medido:** o efeito no equilíbrio. A formação é simétrica e o auto-jogo
continua terminando, mas a tabela de vitórias antes/depois não foi rodada.

### 7.17 A rede que não guardava nada, e a tela que diz o porquê — **FEITO**

Duas lacunas de diagnóstico, nenhuma delas de regra de jogo.

- **`npm run pvp` não estava no CI.** O teste que percorre o PvP inteiro — dois
  navegadores, dois logins anônimos, acordo de semente, jogada de ida e volta —
  existia desde a 7.16 e só rodava quando alguém lembrava de chamá-lo na mão.
  Ou seja: o único caminho que exercita a REDE continuava sem rede. Agora é o
  job `pvp-ponta-a-ponta`, a cada push. O Playwright é instalado fora da árvore
  e achado por `NODE_PATH`, como no ambiente de desenvolvimento — ele não é
  dependência daqui.
- **`/status`** (`ui/StatusPage.tsx`). Os motivos já eram dado desde a 7.15,
  mas só apareciam depois do clique, para quem estava jogando. Quem não
  conseguia entrar tirava foto da tela. Agora a pessoa pergunta sozinha: as
  credenciais estão no build, **com qual projeto do Firebase ele fala**, o
  login anônimo entrou, e — atrás de um botão, porque escreve — se dá para
  criar e apagar uma sala. O id do projeto é a linha que mais paga: apontar
  para o projeto errado tem o mesmo sintoma de regra errada, e era o único
  item que só se verificava abrindo o painel do deploy.

A situação de cada linha é regra pura (`ui/statusDoSistema.ts`), como o
`pvpSync.ts`; a tela é só desenho. A sonda de escrita mora em `firestore.ts`,
ao lado de `createLobby`, e foi verificada contra o `firestore.rules`
versionado: cria a sala e apaga.

Dezenove testes novos. O **canário em produção foi recusado por ora**: dois
Chromium num runner do GitHub também não são rede de verdade, e o que ele
conferiria — credencial e regra publicada — é configuração, que não deriva
sozinha. Volta à mesa quando houver jogadores que o dono não acompanha.

### 7.16 O PvP que nunca funcionou — **FEITO**

O PvP tinha sala, código, tela de espera, `onSnapshot`, validação de snapshot e
regras testadas. E **nenhuma jogada jamais chegou ao adversário**: `syncAction`
publicava `winner: fullState.winner ?? undefined`, e o Firestore recusa
`undefined` — recusando o `updateDoc` INTEIRO. O erro saía num `console.error`
de quem jogava; para o outro lado, o jogo simplesmente não acontecia.

Nenhum teste alcançava: `test:rules` roda o emulador sem cliente, `npm test`
roda o cliente sem rede, e o defeito morava no vão exato entre os dois.

- `firebase/paraFirestore.ts` — `semIndefinidos`, recursivo: `winner` era só o
  primeiro, e cada campo opcional novo seria a mesma escrita recusada outra vez.
- **`npm run pvp`** — os emuladores (Firestore + Auth), dois navegadores, dois
  logins anônimos: sala criada, código ditado, acordo de semente, jogada de ida,
  turno passado, jogada de volta, os dois tabuleiros conferidos. Com as mesmas
  regras que vão para produção. `npm run pvp:mao` sobe tudo para jogar na mão.
- `client/.env.emulador` e `VITE_FIREBASE_EMULADOR` — credenciais `demo-`,
  versionadas de propósito, para o comando funcionar na máquina de qualquer um.
- [`PvP.md`](./PvP.md) — o passo a passo de produção e a tabela sintoma → causa.

A dívida 4 (§7) deixou de ser "nunca testado" e virou "testado contra o
emulador". O que continua em aberto é o serviço de produção: latência real,
reconexão, aba que dorme.

### 7.15 O PvP honesto — **PARCIAL**

Duas partes fechadas, duas em aberto.

**A sala diz por que não dá.** "Erro ao criar sala. Tente novamente." era a
única saída de quatro falhas, e mentira em duas: sem credenciais do Firebase,
ou com o provedor Anônimo desligado no console, tentar de novo nunca
resolveria. `firebase/diagnosticoPvp.ts` torna o motivo DADO
(`disponibilidadeDoPvp` antes do clique, `motivoDaFalha` depois,
`CHAVE_DO_MOTIVO` amarrando motivo → frase num `Record` exaustivo), o
formulário vira aviso quando não há o que tentar, e o menu para de prometer o
que a sala não cumpre. Onze testes.

**Ninguém sorteia a partida sozinho.** O host chamava `createInitialState()` e
publicava o resultado — montava os DOIS baralhos. Agora:
- `rng.ts` ganhou `mulberry32`, `sementeDeTexto`, `comSemente` e o ÚNICO
  `embaralhar` do projeto (eram três cópias, duas chamando `Math.random()`
  direto, então a montagem ficava fora de qualquer semente).
- `createInitialState(recipes, semente)` é determinística, `matchId` incluso.
- `sementeDaPartida.ts`: commit-reveal em três passos, com o passo lido do
  DOCUMENTO da sala (`firebase/acordoDeSala.ts`), não de memória de cliente.
- O estado inicial **não atravessa mais a rede**: `gameState` nasce `null` e os
  dois clientes montam a mesma partida da semente acordada.
- O compromisso é imutável e as metades são de escrita única — por regra do
  Firestore *e* por verificação no cliente.

Cinquenta e um testes novos (25 de RNG, 17 de commit-reveal, 9 de acordo de
sala) e dez de regras no emulador.

**Em aberto:** publicar a AÇÃO em vez do estado, com cada cliente aplicando
pelo redutor de `shared/` e recusando o ilegal; e dividir o documento (mão e
baralho privados por jogador), que é o que ainda deixa o adversário ver a sua
mão. O que **nenhum** dos dois resolve, e só servidor resolve: o host que cala
no passo 3 depois de ver a metade do guest, e arbitragem de abandono.

### 7.14 A mira que não chegava ao olho — **FEITO**

A mira do alvo sobe para uma camada própria, acima das peças
(`board/CamadaDeMira.tsx`), e volta para a borda da casa. Ganha uma
respiração que esmaece até 0,55 e nunca até zero. O tempo de pulso sai de
`PULSO`, tabela nova em `art/motion.ts` — pulso não é efeito e não responde
ao `ORCAMENTO`. Ver `Armadilhas.md`, "A mira que existia no DOM e não chegava
ao olho".

### 7.13 O cavalo que marcha — **FEITO**

O Cavaleiro passa a andar em linha reta, até 2 casas (3 com o Corcel), e a
animação o leva CASA POR CASA (`marchaDePeca`). O L saiu: o curto prendia a
peça numa cor, o longo alcançava tudo mas lia como salto — três caminhos
mínimos, nenhum visível. A Investida fica com a mesma forma e uma casa a
mais, e o que a distingue vira o preço (dano, Atordoar, o turno inteiro), não
o desenho. Ver `Armadilhas.md`, "O cavalo que alcançava tudo e mesmo assim
lia como salto".

### 7.12 O movimento que prendia a peça — **FEITO**

Medido depois que o dono do projeto disse que a movimentação nova não tinha
ficado interessante: 60 partidas de auto-jogo na regra antiga (worktree em
`c51f36b`), 60 na nova, e duas partidas no navegador. As duas regras da 7.10
conservavam um invariante que ninguém tinha escolhido.

| alcance (BFS sobre destinos legais) | antes | 7.10/7.11 | 7.12 |
| --- | --- | --- | --- |
| Lanceiro | 37/37 | **7/37** (a coluna) | 37/37 |
| Cavaleiro | 37/37 | **13/37** (a cor) | 37/37 |

- **Lanceiro**: coluna (↑↓) **+ as duas diagonais da FRENTE**, 1 casa. Andar e
  bater voltam a se sobrepor. Opções 1,62 → 3,24; na hora de mexer 1,37 → 2,89.
- **Cavaleiro**: o L vira as **12 casas a distância 3 fora de linha**, que
  trocam `(q−r) mod 3`. Opções 3,89 → 5,84. As três formas do anel passam a se
  repartir sem sobrepor: 18 em linha (Investida), 12 fora de linha a 3 (o L),
  6 a distância 2 (só o Salto do Assassino).
- A Investida fica como estava: reta, até 3, exclusiva.
- Partida: 17,5 → 14,6 turnos; invocações 11,5 → 9,7.

Helpers novos: `ehParaFrente` (o terceiro e último lugar onde a regra encosta
na orientação da tela) e `caminhoDoLLongoBloqueado` — cada casa do L longo tem
exatamente três caminhos mínimos, e basta um livre.

### 7.11 A formação inicial: a cunha — **FEITO**

Consequência direta da 7.10. Com o Lanceiro virando peão — anda na COLUNA —,
o que nascia logo acima do Rei tapava a casa de invocação, e o Rei abria a
partida na ponta da formação em vez de atrás dela.

- **Rei na PONTA**: a casa que se sobressai na base do tabuleiro, `(0,3)` no
  p1 e `(0,-3)` no p2. Com o topo chato ela é o fim da coluna do meio, e o
  tabuleiro tem uma em cada extremidade — uma para cada lado.
- **Um Lanceiro em cada diagonal do Rei**: `(-1,3)` e `(1,2)` no p1. A ponta
  tem só TRÊS vizinhas dentro do tabuleiro (↖ ↑ ↗), que é exatamente o tamanho
  da cunha.
- **A casa da coluna fica VAZIA** no meio da cunha — `(0,2)` no p1. É por ela
  que o Rei invoca, e não é para onde Lanceiro nenhum anda.
- O p2 é o giro de 180° do p1 (coordenada negada): a mesma cunha, virada, que
  na tela lê ↙ e ↘.
- **Consequência de jogo:** na ponta o Rei tem UMA casa de invocação, não
  duas. A primeira invocação da partida tem um destino só.

Seis testes novos, no mesmo lugar e no mesmo espírito da 7.10. Eles não
procuram `↖`/`↗` literais na regra — procuram a FORMA: uma diagonal de cada
lado do Rei, a coluna livre entre elas, apontando para dentro do tabuleiro.

### 7.10 O movimento das peças, e o fim de partida que não se anunciava — **FEITO**

O giro da grade da 7.8-D (bico para cima → topo chato) não mudou regra
nenhuma no motor, mas mudou o que uma regra SIGNIFICA na tela — e só o
Lanceiro nomeava um eixo pela letra, então só ele girou junto. Aproveitou-se
para redesenhar as três peças de movimento.

- **Lanceiro**: peão. Anda na coluna (↑↓, 1 casa), bate nas 4 diagonais (até
  2). Andar e bater em eixos disjuntos.
- **Arqueiro**: o espelho — anda só nas diagonais. Os dois cobrem as seis
  direções sem repetir. Ataque inalterado.
- **Cavaleiro**: o L. As seis casas a distância 2 na diagonal, as MESMAS do
  Salto do Assassino: o que separa as peças é o caminho, não o destino. Num
  hexágono o L tem dois desvios, e basta um livre.
- **Investida exclusiva**: ou anda e ataca, ou investe. Dado na behavior
  (`especialConsomeOTurno`), não `if` de classe no redutor.
- O **Corcel** deixou de estender o Cavaleiro: forma não tem alcance. Aberto.
- **Log**: a linha de fim de turno estava cravada em inglês — a mais repetida
  do log, e sozinha bastava para a narração parecer não traduzida. E a
  partida acabava em silêncio: o anúncio do motivo virou inscrição única na
  transição de fase, com `RITMO.anuncioDeFim` para entrar DEPOIS do golpe.

Trinta testes novos (22 de movimento, 8 de fim de partida).

### 7.9 Som

- [ ] Só depois do visual: a trilha e os efeitos se desenham contra o ritmo das animações, que ainda não existe.

### 7.18 Plano de Lançamento (C → A → B → D) · **FEITO**

Os quatro bloqueios catalogados em `Plano_Lancamento.md`:

- [x] **Tarefa C — `ErrorBoundary` (`ui/RedeDeSeguranca.tsx`):** captura exceções na raiz dentro de `MotionConfig`, registra erro + `componentStack` no console e oferece 3 saídas (Recarregar, `/status`, Recomeçar apagando `CHAVE_DO_ESTADO_PERSISTIDO` exportada de `gameStore.ts`).
- [x] **Tarefa A — Abandono no PvP:** sinal explícito único no `pagehide` (`saiu` em `LobbyDoc` + `sinalizarSaida`/`limparSaida`), vigia local sem heartbeat (`RITMO.abandonoSuspeito` 45s / `RITMO.abandonoConfirmado` 120s), regra pura (`hooks/abandonoDoAdversario.ts`), faixa no rodapé (`ui/AvisoDeAbandono.tsx` com `data-abandono`), `WinReason` estendido com `'abandon'` + sincronização de `winReason` e texto em `GameOverUI`.
- [x] **Tarefa B — Sobreviver a F5 / aba morta no celular:** `lobbyId`, `lobbyCode`, `myRole` e `isPvP` no `persist` (mantendo `currentView` fora), verificação única no arranque (`obterSala` + `hooks/retomadaDePvp.ts`), adoção única do estado remoto (`retomarEstadoPvpRemoto`) sem afrouxar `pvpSync.ts`, limpeza de `saiu: null` na volta, reconstrução no Turno 1 por semente e metade secreta do host em `hexum-semente-<lobbyId>` (`firebase/sementeLocal.ts`).
- [x] **Tarefa D — `index.html`, SEO e ativos públicos:** meta description + Open Graph + Twitter cards em pt-BR, `public/og.png` (1200×630), `public/apple-touch-icon.png` (180×180) e `public/manifest.webmanifest` gerados do mesmo vetor via `npm run marca`, `theme-color` sincronizado com `PEDRA[900]`, `public/robots.txt` bloqueando `/status` e `aplicarIdioma` centralizado em `art/tema.ts`.

> **Meta da Fase 7:** um print do jogo é reconhecível como Hexum sem o logo
> aparecer.
