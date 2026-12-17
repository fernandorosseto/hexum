# Design Visual do Hexum

Proposta de identidade visual, as técnicas para produzi-la e a ordem em que
isso deve ser feito. A sequência executável está na **Fase 7** do
[`Plano_Implementacao.md`](./Plano_Implementacao.md).

> **Estado:** a Fase 7.0 está feita — a arte raster das unidades saiu, a
> animação está desligada atrás de um interruptor, e os glifos provisórios
> deste documento já estão no jogo. Tudo daqui para a frente é proposta.

---

## 1. O diagnóstico, antes da proposta

Não dá para propor estilo sem dizer o que está errado. Quatro coisas, e nenhuma
delas é "a arte é feia":

**1. O jogo tem nove cores de sinal competindo.** No tabuleiro, ao mesmo tempo:
amarelo = seleção, vermelho = alvo, esmeralda = movimento, ciano = invocação,
verde = veneno, laranja = queimadura, ciano de novo = atordoado, amarelo de novo
= invulnerável, azul = enjoo de invocação. Duas delas repetem matiz com
significado diferente, e **vermelho de "alvo hostil" era a mesma família do rosa
que marcava o p2**. Isso não se conserta pintando melhor: conserta-se tirando
cor do sistema.

**2. Havia dois pares de cor de jogador rodando juntos.** O sprite desenhava
ciano/rosa (`UnitSprite.tsx`), o CSS dizia verde/roxo (`--p1-hex: #0b622f`,
`--p2-hex: #602471`) e os logs chamavam os jogadores de "Blue" e "Purple". Três
respostas para "de quem é esta peça".

**3. Nada tinha fonte única.** Cada arquivo escolhia a própria cor na mão. Não
existia um lugar para mudar o visual do jogo — existiam trinta.

**4. O peso.** `dist/` tinha ~19 MB, e **15 MB eram duas imagens**: `hexum.png`
(8,9 MB) e `muralha_gelo.png` (6,4 MB). As oito artes de unidade somavam mais
3 MB. Um jogo de tabuleiro de 37 casas baixava mais do que precisa um jogo de
tiro.

Medido depois da Fase 7.0: **19 MB → 9,6 MB**; os 8,9 MB que sobravam eram um
arquivo só, o logo do menu, e ele saiu na Fase 7.8 (§9-A). **19 MB → 0,98 MB**,
e não há mais um raster sequer em `client/src/assets/`.

---

## 2. A proposta: **Heráldica de Esmalte**

> Peças que são **brasões**: silhueta chapada de alto contraste, em esmalte de
> uma cor só, sobre pedra cortada. Sem gradiente dentro da figura, sem
> sombreamento pintado, sem perspectiva. Um único metal — latão — e ele é o
> único brilho do jogo.

O jogo é xadrez encontrando Magic num tabuleiro hexagonal. A heráldica é o
vocabulário nativo desse cruzamento: é literalmente o sistema que a Europa
inventou para **identificar quem é quem num campo, à distância, no meio da
confusão** — que é exatamente o problema de um tabuleiro com 14 peças, badges de
HP, realce de alcance e marcadores de buff.

### As três regras que fazem a identidade

**Regra 1 — O CORTE.** Todo canto do jogo é cortado em 30°, nunca arredondado.
Tile, medalha, carta, botão, painel, caixa de log: o ângulo do hexágono do
tabuleiro propagado para dentro da interface. É a assinatura, e ela não custa
nada: é uma variável de CSS e uma função de SVG.

**Regra 2 — DUAS TINTAS E UM METAL.** O jogo inteiro usa dois esmaltes (um por
jogador) mais latão. As peças se distinguem por **forma**, não por cor. Cor
nova só entra no sistema se tirar outra.

**Regra 3 — SILHUETA PRIMEIRO.** Nenhuma peça é aprovada antes de ser
reconhecível **em preto chapado, a 32px**. Detalhe interno é luxo; silhueta é
função.

### Por que esta e não outra

| Candidato | Por que não |
| --- | --- |
| **Nanquim e aguada** (pincel, papel, aquarela) | Lindíssimo e muito distinto. Mas é raster (volta o peso), é difícil manter 30 cartas coerentes sem mão treinada, e **não recolore**: você desenharia cada peça duas vezes, uma por jogador. |
| **Papel recortado** (camadas chapadas + uma sombra) | Leve, vetorial, simpático. Perde no tom: o jogo é tático e tenso, e papercraft puxa para o fofo. É a segunda opção se você quiser o jogo mais leve e menos sério. |
| **Pixel art** | O mais barato de produzir. Mas fixa a resolução, briga com os badges numéricos em cima da peça, e a 37 casas vira ruído. |
| **3D / low-poly isométrico** | Bonito, caro, e hexágono com perspectiva atrapalha a leitura de distância — que é a mecânica inteira do jogo. |

A heráldica ganha nas três restrições que o projeto tem de verdade: **é
produzível por uma pessoa**, **escala para dezenas de cartas** e **é leve por
construção**.

---

## 3. A decisão mais importante: o tabuleiro vai CLAREAR

Hoje o jogo é escuro sobre foto escura, com peças em neon saturado por cima.
É a estética de 2012 e tem um custo real: contraste baixo entre tabuleiro e
fundo, e saturação alta demais nas peças para compensar.

**Proposta: superfície clara, peça escura.** Tabuleiro em pedra clara, peças em
esmalte saturado, latão como único brilho. É o que faz o jogo parecer um
tabuleiro de verdade numa mesa bem iluminada em vez de uma masmorra — e é o que
"leve e polido" quer dizer na prática.

O tema escuro continua existindo: com os tokens, é uma troca de valores, não uma
reescrita. Mas o **padrão deve ser o claro**.

**Feito na 7.2 — e com uma correção que só o navegador mostrou.** A primeira
versão pôs o FUNDO também em pedra clara (`PEDRA[100]`→`[200]`), e o tabuleiro
sumiu dentro dele: tile a `#F2F5F8` sobre fundo a `#DDE3EA` não é contraste, é a
mesma coisa duas vezes. "Superfície clara" é o TABULEIRO; a mesa em volta
escurece (`PEDRA[300]`→`[400]`) justamente para o tabuleiro ter onde aparecer.
O tema escuro foi verificado como troca de variáveis em tempo de execução: o
tabuleiro inteiro vira sem recarregar e sem um segundo caminho de código.

---

## 4. Personagens: a técnica

### A grade

**24×24, margem de 2.** Nada encosta na borda. Traço base **2 unidades**, e as
exceções (2,2 / 2,4 / 2,6) existem para hierarquia, não por acaso.

**Só os ângulos do hexágono:** 0°, 30°, 60°, 90°, 120°, 150°. Curva só onde a
forma É curva (um arco de arco, um halo). Essa única regra é o que faz nove
desenhos feitos em dias diferentes parecerem a mesma família.

### A primitiva por papel

Cada classe recebe **uma primitiva dominante**, e é ela que separa duas peças a
20px, quando o detalhe já morreu:

| Primitiva | Lê como | Classes |
| --- | --- | --- |
| **Triângulo / ponta** | rápido, letal | Assassino (capuz pontudo) |
| **Retângulo / topo chato** | pesado, lento | Cavaleiro (elmo), Estrutura (alvenaria) |
| **Círculo** | sagrado, autoridade | Clérigo (halo), Rei (coroa) |
| **Hexágono** | arcano | Alquimista (selo) — e é o motivo do jogo |
| **Diagonal** | alcance | Lanceiro (haste), Arqueiro (flecha) |

### A coisa que rompe o círculo

**Cada peça tem exatamente UM elemento que cruza a borda da medalha**: a ponta
da lança, a flecha, as pontas da coroa, a crista do elmo. É o gancho de
silhueta — é por ele que você reconhece a peça antes de ler o desenho. Um só:
dois viram ruído.

### O que NÃO entra no glifo

Gradiente, filtro, sombra, textura. O brilho mora na **medalha** (o disco de
esmalte), nunca no desenho. **E nenhuma cor, preto incluído.**

A primeira versão desta regra abria exceção: preto com opacidade valia como
entalhe interno — fresta de visor, vazio do capuz, junta da alvenaria. A folha
de contato (§11) matou a exceção no primeiro render. Mancha escura por cima só
existe enquanto houver cor; no teste de silhueta ela evapora e o elmo vira uma
pá chapada, o capuz vira um pentágono e a muralha vira uma caixa. As três
viraram.

**O vazio interno é BURACO no próprio caminho** (`fillRule="evenodd"`), nunca
mancha por cima. Sobrevive à silhueta, sobrevive à impressão em preto, e de
quebra deixa o **esmalte do dono aparecer por dentro do glifo** — a peça ganha
a própria cor no vazio, sem um segundo elemento.

### A regra que faz a peça servir aos dois jogadores

**O glifo pinta por `currentColor`.** Ele não sabe de que cor é: quem o usa
decide. É por isso que a mesma arte serve ao p1 e ao p2, à carta na mão, ao
construtor de deck e ao tutorial — sem segunda arte, sem segunda exportação,
sem um arquivo saindo de sincronia com o outro. Há teste que falha se um glifo
cravar a própria cor.

### E a regra que a anterior deixava faltando: o ARO

`currentColor` resolve arte e abre um buraco: se a única diferença entre a
peça do p1 e a do p2 é o matiz do esmalte, então **tirada a cor as duas peças
são a mesma peça**. Daltonismo, escala de cinza, impressão em preto — nos três
o tabuleiro vira uma cor só. É o mesmo erro que o tabuleiro cometia com as
nove cores de sinal (§7), um nível abaixo.

Então o dono também é **forma**: o aro da medalha é **liso no p1 e entalhado
no p2** — seis dentes curtos, um por direção do hexágono, nos mesmos ângulos
das pontas do tile. A diferença está no **contorno**, que é o que sobrevive a
qualquer redução. `client/src/art/aro.ts` tem a geometria e a única pergunta
sobre dono (`aroEhEntalhado`); `art/AroEntalhado.tsx` desenha.

Três coisas que a verificação ensinou, nesta ordem:

| Tentativa | O que aconteceu |
| --- | --- |
| Polígono-estrela de seis pontas | Retas entre as pontas: o olho fecha em **hexágono**. O p2 virava peça de outro formato, não a mesma com outro aro. Os vãos viraram **arcos** do mesmo raio do aro liso. |
| Dente de 0,075 do raio | Nítido na folha de contato, **invisível no jogo**: a peça tem uma aura de identificação borrada logo fora da medalha, e o dente nascia dentro do borrão. |
| Dente de 0,11 | A ponta sai três unidades além da aura. Vão de 45° de arco contra 15° de dente: redondo com dentes. É o valor de hoje. |

A Muralha não tem medalha — o glifo é desenhado em tamanho de casa. Ela ganha
um **plinto** com os mesmos seis dentes, achatado em Y porque é visto de viés.

### Onde isso já está

`client/src/art/UnitGlyph.tsx`. Substituir uma peça é trocar os caminhos nesse
arquivo; **nenhum outro arquivo precisa mudar**. Era esse o ponto de tirar o
`includes` de cor e id de dentro do motor de desenho.

A 7.4 passou os oito glifos pela folha de contato. Quatro mudaram, e em todos
os casos foi a folha que acusou — nenhum apareceu em typecheck, lint ou teste:

| Peça | O que a folha mostrou | O que virou |
| --- | --- | --- |
| **Lanceiro** | Em silhueta era uma **flecha** — o glifo do Arqueiro em tamanho maior. Duas classes, uma leitura. | Arma de haste na **vertical**, lâmina estreita e **orelhas** (a travessa do chuço). Flecha nenhuma tem travessa. A primeira volta pôs travessa reta e larga, e a folha devolveu uma **cruz latina**: o glifo do Clérigo. Viraram esporões curtos. |
| **Assassino** | Capuz: em silhueta, pentágono chapado a dois pixels do elmo do Cavaleiro. Tentativa 2, adagas cruzadas: as duas guardas se encontram no centro de rotação e a 32px aquilo é um borrão com quatro pernas. | **Adaga na diagonal** — a 60°, na grade de ângulos. A diagonal só ficou livre porque o Lanceiro foi para a vertical; hoje nenhuma outra peça é diagonal. |
| **Estrutura** | "Caixa". Depois, com ameia rasa, "caixa com tampa". | **Muralha ameada**: três dentes de 4,3 com vãos de 3 por 5 de fundo — recorte de silhueta, não textura. A fiada horizontal é **partida ao meio**: de ponta a ponta ela lia como linha de tampa. |
| **Cavaleiro** | As frestas do visor sumiam na silhueta: o elmo virava uma pá. | Frestas como **buraco**, crista em bloco (era uma lasca de 3×2,5 que sumia a 32px). |

**Rei**, **Arqueiro**, **Alquimista** e **Clérigo** passaram. O Arqueiro ganhou
massa (arco mais grosso, ponta maior, as empenas de fio saíram) porque a 20px
o conjunto todo era linha.

Resultado: **oito silhuetas distintas a 20px**, sem rótulo e sem cor.

---

## 5. A paleta

Valores exatos. Vivem em `client/src/art/tokens.ts`, espelhados no `:root` do
`index.css`. **Nenhum componente inventa cor.**

### Pedra — a superfície

| Token | Valor | Onde |
| --- | --- | --- |
| `PEDRA[50]` | `#F2F5F8` | tabuleiro claro, casa livre |
| `PEDRA[100]` | `#DDE3EA` | texto sobre escuro, aresta do tile |
| `PEDRA[300]` | `#8E9AA8` | texto secundário, traço frio, **a mesa no tema claro** |
| `PEDRA[200]` | `#C4CDD8` | o degrau entre `100` e `300`, acrescentado na 7.2 |
| `PEDRA[400]` | `#5C6977` | peça exausta (o cinza que diz "já jogou") |
| `PEDRA[600]` | `#2E3742` | painel, carta |
| `PEDRA[700]` | `#232A33` | painel recuado |
| `PEDRA[800]` | `#1B2027` | fundo do tema escuro |
| `PEDRA[900]` | `#14181D` | o mais fundo |

### Latão — o único metal, o único brilho

| Token | Valor | Onde |
| --- | --- | --- |
| `LATAO.claro` | `#E0B056` | seleção, foco, a coroa do Rei |
| `LATAO.base` | `#C8912F` | borda de carta de artefato, aro do turno ativo |
| `LATAO.escuro` | `#A97C2C` | sombra do metal |

Latão é caro de propósito: se ele aparecer em tudo, para de significar "olhe
aqui".

### Esmalte — de quem é a peça

| | base | claro | escuro |
| --- | --- | --- | --- |
| **p1** | `#2E6FA8` | `#5FA3D9` | `#1C4568` |
| **p2** | `#A83A3A` | `#D96A5F` | `#6E2222` |

Azul e vermelho sobrevivem a daltonismo vermelho-verde, que é o tipo comum — e
é por isso que o **par de sinal não pode ser vermelho e verde** (§7). Para
proteger também o caso raro: o aro da medalha do p2 é **entalhado**, o do p1 é
**contínuo**. A peça se identifica por forma mesmo sem cor nenhuma.

---

## 6. As cartas

**Uma carta é um objeto tipográfico, não uma moldura com uma figura dentro.**

A grade:

```
┌──────────────────┐   custo:  hexágono de latão, canto superior esquerdo
│ ⬡3        NOME   │   nome:   uma linha, corta com reticências, nunca duas
│ ┌──────────────┐ │   janela: o GLIFO grande, sobre o esmalte do dono
│ │              │ │   faixa:  UNIDADE · FEITIÇO · ARTEFATO
│ │    glifo     │ │   texto:  a regra, em até três linhas
│ │              │ │   stats:  ⚔ e ♥ no rodapé, só em unidade
│ └──────────────┘ │
│ ─── UNIDADE ──── │
│ regra da carta   │
│ ⚔1          ♥4  │
└──────────────────┘
```

**A regra que vale mais do que a arte:** a janela da carta mostra **o mesmo
glifo que a peça no tabuleiro**. Aprender o ícone na mão passa a ensinar o
tabuleiro. Antes era uma arte na carta e outra coisa na peça, e a mão não
ensinava nada — já está corrigido em `HandUI`.

Tipo de carta se distingue por **o corte e a faixa**, não por cor de fundo: a
mão precisa ser lida como um conjunto, e cinco fundos diferentes destroem isso.

Tipografia: uma fonte de display para nomes, uma de texto para regras, escala
modular (12 / 14 / 16 / 20 / 28). Hoje é Inter em tudo, o que é defensável e
quase certamente deve ficar até a Fase 7.6.

### O corte diz o tipo, e sobrevive à escala de cinza

Tudo isso está feito desde a 7.5, em `client/src/ui/Carta.tsx`. O que a regra
"corte e faixa" virou, concretamente:

| Tipo | Cantos cortados | Por quê |
| --- | --- | --- |
| Unidade | os quatro | é a mesma forma do tile e da peça: o que entra em campo |
| Artefato | só os de baixo | a carta lê como objeto **apoiado** |
| Feitiço | só os de cima | lê como algo que **vem do alto** |

Os três saem de `corteCss(perna, cantos)` em `art/tokens.ts`, do mesmo
`CORTE_TAN`. **Não escreva um `clip-path` no componente** — variante nova
entra na função, que é a fonte única do corte de 30° (CLAUDE.md §4). Há teste
que reprova um `clip-path` que não tenha saído dela.

O fundo da carta é o MESMO nos três tipos, e há teste para isso. O que havia
antes eram cinco fundos coloridos — verde para unidade, âmbar para artefato,
roxo para feitiço — e os dois primeiros eram o par de cor de jogador ANTIGO
(`#0b622f` e `#602471`), brigando com o esmalte azul/vermelho do tabuleiro.

### Três tamanhos, um componente

`pequena` (92px, a mão: sem regra — a mão é um conjunto, não um texto),
`media` (158px, o construtor de baralho: regra em exatamente três linhas, por
ALTURA e não por `-webkit-line-clamp`, que o React nem sempre serializa e
deixou meia quarta linha vazando da carta) e `grande` (232px, o detalhe).

### A marca é desenho; emoji é fonte de terceiro

⚔ e ♥ eram literais, no tabuleiro e na carta. Emoji é cor e fonte de QUEM
abre o jogo: o de espadas cruzadas cai para um contorno fino em quase toda
fonte de sistema e, ao lado do número, lê como um "x" solto; o coração sai
colorido numa fonte e preto em outra, furando o esmalte do dono. Hoje são
`art/Marca.tsx`, na mesma grade de 24 dos glifos, por `currentColor`, e têm
que continuar legíveis a 12px — que é o tamanho na peça.

### E a leitura de id de carta é UMA

`ui/cartaDados.ts`. Eram três — mão, detalhe e construtor —, cada uma com um
pedaço do conjunto, e a do construtor indexava `UNIT_DESCRIPTIONS` por
`unitId` quando o mapa é por CLASSE: a descrição do herói vinha vazia desde
que a tela existe, e ninguém viu porque era a terceira cópia. É a §3.2 do
CLAUDE.md em outra casa.

---

## 6-A. A moldura: painéis, botões e tipografia

A carta e a peça já estavam resolvidas quando o resto da interface ainda era
Tailwind cru. A 7.6 fechou essa distância.

### Duas fontes, e a de display paga caro

**Inter** para texto, **Cinzel 700** para display, as duas hospedadas no
repositório (`client/src/assets/fontes/`, OFL 1.1). O `@import` do Google
Fonts saiu: fonte de tela não é dependência de rede, e aquele import era o
único erro de console que o projeto tinha.

Cinzel é capitular romana inscricional. Ela paga em CAIXA ALTA e GRANDE, e
custa em qualquer outro lugar — a minúscula dela é versalete e o algarismo
tem desenho de texto, que estraga o relógio do HUD. Por isso **ela não sai
solta em `style`**: sai por `ui/Tipografia.tsx` (`Titulo` e `Rotulo`), que já
trazem a caixa alta e o rastreio junto. **Número e nome de carta não passam
por ali.**

### Uma primitiva por controle, e o corte em todas

`Painel`, `Botao`, `Abas`, `Campo`, `BotaoFlutuante`, `Girando`. Antes, cada
tela montava a sua: `bg-slate-900/95 backdrop-blur-xl border border-white/10
rounded-2xl` aqui, `bg-black/40 rounded-xl` ali, `bg-[#0a0d12] rounded-3xl`
acolá. Catorze arquivos, ~550 cores literais, e nenhum deles cortado em 30°.

Duas regras dentro disso:

- **A aresta é camada, não `border`.** `clip-path` corta a borda do CSS fora
  junto com o canto; por isso `Painel` desenha duas camadas, a de baixo
  servindo de moldura de 1px.
- **Numa tela, só UMA ação é a ação.** O latão não se repete: o resto é
  `neutro` ou `fantasma`. É o que faz "Start Battle" se ler de longe num
  menu de cinco botões.

### Cor de jogador fala de JOGADOR, e de mais nada

O HUD dizia que o p1 era verde (`#0b622f`) e o p2 roxo (`#602471`) enquanto o
tabuleiro já pintava azul e vermelho: **dois pares de cor de jogador rodando
ao mesmo tempo**, que é a mesma forma do bug da arte raster. E o contrário
também acontecia — a mana era azul (a cor do p1, inclusive para a mana do p2),
o relógio era azul quando ativo e vermelho quando curto, a vitória era
esmeralda e a derrota roxa, e o selo de "conjurar" do Simulador era roxo
contra o vermelho de "equipar".

Hoje:

| O que se diz | Como se diz |
| --- | --- |
| De quem é a peça, a carta, a entrada de log | **Esmalte**, sempre por `esmalteDe` |
| Recurso, ação principal, urgência, acerto | **Latão** |
| Moldura, superfície, texto, estado inativo | **Pedra**, pelas chaves `moldura*` do tema |
| "O que está atrás não é o assunto" | **`VEU`**, o escurecimento com alfa |

Vitória e derrota se distinguem por **forma**: o mesmo glifo do Rei, com o aro
inteiro ou **rompido**, de pé ou tombado. Sobrevive a `grayscale(1)`, que é o
teste.

### Ícone de interface é um quarto conjunto, e sabe que é

`art/Icone.tsx`. Os outros três — `UnitGlyph` (a peça), `CardGlyph` (a carta),
`Marca` (⚔ e ♥, que são DADO DE REGRA) — são arte de jogo. Este é navegação:
nada aqui é regra, e por isso ele pode existir sem nunca aparecer no tabuleiro.

Ele nasceu porque o menu, o tutorial e os botões flutuantes vinham com emoji:
⚔️ 🛠️ 👥 🃏 📖 📩 ⏱️ ⌨️ 👑 💎 📜 🇧🇷 🇺🇸. Em texto corrido de menu emoji
continua aceitável; **como sinalização, não** — sai colorido numa fonte e
chapado em outra, muda de largura por plataforma e não obedece ao tema. A
bandeira tinha um problema a mais: **língua não é país**. Hoje se diz PT/EN.

### A rede

`client/src/ui/superficie.test.ts` falha se um componente de `ui/` ou o `App`
nomear cor — hexadecimal, `rgba(` ou classe de paleta do Tailwind. A ÚNICA
isenção é o logotipo do Google na tela de login, e ela é de princípio: marca
de terceiro se reproduz nas cores da marca, e recolori-la para o latão do jogo
seria o erro oposto.

`client/src/animations/` fica de fora por enquanto, declaradamente: são ~110
literais, e redesenhar cada efeito é o trabalho da 7.7.

### A moldura flutua SOBRE o tabuleiro, e isso tem um preço

HUD, mão, log e botões são camadas fixas por cima do tabuleiro. Duas regras,
as duas pagas com bug de partida real:

1. **Faixa que atravessa a tela não recebe clique.** A faixa da mão vai de
   ponta a ponta, mas no desktop a mão encosta à direita: a metade vazia,
   com `pointer-events-auto`, engolia o clique das quatro casas da fileira de
   baixo — a fileira do Rei do p1 —, e o jogador não conseguia invocar ao lado
   do próprio Rei. `pointer-events-none` na faixa, `auto` no conteúdo.
2. **O tabuleiro reserva a altura da mão** (`md:pb-44`). Sem isso, em janela
   baixa a carta cobre a casa de verdade, e aí não há `pointer-events` que
   resolva.

A rede é `npm run cliques`: as 37 casas, em quatro tamanhos de tela,
`elementFromPoint` no centro de cada uma. É o tipo de bug que não aparece em
teste unitário (jsdom não faz layout), nem no console, nem no log do jogo —
o clique simplesmente não chega. Camada nova da 7.7 passa por essa rede.

---

## 7. Tiles, tabuleiro e o sistema de sinal

### O tile não é arte, é superfície

O tabuleiro precisa sobreviver a 14 peças, realce de alcance e marcador de
estado por cima. Então:

- **Faixa de luminosidade estreita** — o tabuleiro inteiro vive em ~10% de
  variação de valor. Tile com textura forte compete com a peça e perde.
- **Uma fonte de luz, do alto à esquerda.** Uma sombra curta por peça, uma
  sombra interna suave no aro do tabuleiro. É isso que lê como "polido"; não
  é brilho, é consistência de luz.
- **O corte na aresta do tile**, que amarra o tabuleiro ao resto da UI.

**Feito na 7.2.** O corte do tile sai da MESMA função que o corte de painel
(`pontosHexagonoChanfrado` e `corteCss`, em `art/tokens.ts`), e há teste
provando que as doze arestas do tile chanfrado continuam nos seis ângulos
permitidos — não há como o corte inventar um ângulo fora da família por
acidente.

Uma ressalva medida no navegador: o chanfro do tile é **menor** que o de painel
(`CHANFRO_TILE` = 0,09 contra `CHANFRO` = 0,18). No tabuleiro o corte vira VÃO
entre casas vizinhas, porque duas casas cortam o mesmo canto; a 0,18 o vão fica
largo a ponto de o tabuleiro parar de ler como trama hexagonal e virar um
punhado de octógonos soltos.

### O sistema de sinal — o maior ganho disponível

Nove cores viram **um metal mais a forma**:

| O que | Como | Por quê |
| --- | --- | --- |
| **Seleção** | aro de latão, e o corte da casa se abre | latão já é "olhe aqui" |
| **Alcance de movimento** | ponto central claro + aresta acesa | achromático, não disputa matiz |
| **Alvo hostil** | quatro traços de **mira** nos chanfros, na cor do dono do alvo | hostilidade pela FORMA; a cor continua sendo "de quem é" |
| **Invocação** | aresta tracejada | tracejado = "ainda não é seu" |
| **Estado (veneno, queimadura, atordoado…)** | sai do tile, vai para o **anel de marcadores** da peça | estado é da peça, não da casa |

Repare no truque central: **alvo hostil não ganha cor nova**. Era vermelho, e
vermelho já era a cor do p2. Agora a mira é desenho, e a cor segue significando
uma coisa só.

**Feito na 7.3**, em `art/sinal.ts`. Três coisas que a prancheta não previa:

1. **Mover o estado para o anel exigiu DESENHAR o estado.** `BuffIcon`
   desenhava a letra "b" para os onze buffs; qual era o estado vinha só da cor
   da aura no tile. Tirar a aura sem desenhar teria apagado a informação. Daí
   `art/BuffGlyph.tsx`, com doze glifos na mesma grade dos glifos de unidade.
2. **O latão do destaque é do TEMA, não fixo.** `LATAO.claro` sobre o tile
   claro dá contraste 1,55 — a casa selecionada quase some em escala de cinza,
   que é exatamente o que esta seção existe para impedir. Claro no tema
   escuro, escuro no tema claro: 3,87 e 2,90.
3. **O realce precisou virar CAMADA.** Enquanto face e sinal desenhavam juntos
   por casa, o realce de uma casa era pintado por cima pelo tile da casa
   seguinte, e dois dos quatro traços da mira sumiam. O `HexGrid` passou a
   desenhar as 37 faces primeiro e todo o sinal depois.

A prova é um print do tabuleiro em `grayscale(1)` com seleção, alcance e alvo
acesos ao mesmo tempo: os três continuam distinguíveis. No sistema antigo,
"pode mover" (verde) e "pode atacar" (vermelho) viravam o mesmo cinza.

---

## 8. O fundo

Sai a fotografia. Entra: **gradiente chapado da pedra + vinheta + um padrão
hexagonal de baixíssimo contraste** (≤4% de luminância), parado. Resolve três
coisas de uma vez — contraste com o tabuleiro, peso do arquivo, e o fundo parar
de competir com o jogo.

**Feito na 7.2**, em `art/Fundo.tsx`, nas cinco telas que carregavam a foto.
Duas honestidades: o peso era o MENOR dos três motivos (a foto tinha 99 kB, não
os megabytes do logo), e a trama precisou ficar bem menor que o previsto — na
escala do tabuleiro ela lia como um segundo tabuleiro atrás do primeiro, em vez
de textura.

**Feito na 7.8**, e descrito na §9-A: `hexum.png` (8,9 MB) virou um **lockup
vetorial** — a palavra em Cinzel sobre o hexágono chanfrado do tile, em latão
sobre pedra. Um logo de jogo de tabuleiro não precisa ser uma pintura; precisa
funcionar a 16px no favicon e a 1024px na loja, e é vetor que faz isso, do
mesmo arquivo.

Isso matou a **dívida 2** do `CLAUDE.md` inteira, e não "mexeu em arte" no
sentido que a adiou: não havia o que repintar, havia o que desenhar de novo em
vetor.

---

## 9. Animação: o vocabulário de movimento e o orçamento

`client/src/art/motion.ts` é para o TEMPO o que `tokens.ts` é para a
aparência: a fonte única. Duração, curva e o interruptor moram lá, e nenhum
efeito escolhe a sua própria duração — enquanto escolhiam, o jogo tinha
dezoito ritmos, com a Investida em 1,6s e o ataque simples em 0,7s sem que
ninguém tivesse decidido isso.

**Religado na 7.7** (`ANIMACOES_LIGADAS = true`), depois de os efeitos
existirem — não antes. Desligar sempre foi seguro porque animação aqui é
APRESENTAÇÃO e nunca escreveu regra (`CLAUDE.md` §4), e continua sendo: há
teste do caminho desligado (`art/semAnimacao.test.tsx`) rodando com o módulo
mockado em `false`, e os testes da separação simulação/apresentação rodando
com ele em `true`. O interruptor cobre framer-motion, CSS, Tailwind e SMIL de
uma vez.

### O vocabulário

| Duração | ms | O que é |
| --- | --- | --- |
| `impacto` | 130 | o anel de baque na casa atingida |
| `golpe` | 120 | o corte ou o voo do projétil, do atacante ao alvo |
| `ataque` | 250 | o ataque inteiro: `golpe + impacto` |
| `morte` | 320 | o corpo tombando |
| `feitico` | 520 | a conjuração: chegada, floração, assentamento |
| `cura` | 300 | feitiço curto na peça |

Três curvas, cada uma dizendo uma física: `golpe` (sai rápido, assenta
devagar), `queda` (acelera, porque o que vem do alto cai) e `sopro` (abre e
desacelera, para o que floresce no lugar).

### O orçamento, que é cobrado

| Pergunta | Resposta exigida |
| --- | --- |
| O que esta animação **informa** que o estado final não informa? | Se não houver resposta, o efeito não entra. |
| Quanto tempo? | Ataque ≤ 250ms. Morte ≤ 400ms. Feitiço ≤ 600ms. |
| É cancelável? | Tem que ser. Nenhuma ação fica presa esperando desenho. |
| Respeita `prefers-reduced-motion`? | Nas DUAS metades: `index.css` para o CSS e `MotionConfig reducedMotion="user"` para o framer-motion, que escreve estilo inline por JS e passa por baixo de qualquer media query. |

O teto não é promessa de documento: `art/motion.test.ts` compara `DURACAO`
com `ORCAMENTO` e exige que as compostas sejam a soma das partes. É o que
impede um efeito de crescer "só mais 100ms" sem ninguém ver. Medido com tudo
religado: **turno da IA de 4,0 a 8,8s** de parede, contra 12–16s da
coreografia antiga.

### As cinco primitivas

`Baque` (anel hexagonal de latão na casa atingida — diz ONDE o golpe caiu,
que é o que o número de vida não diz quando três peças mudam no mesmo turno),
`Corte` (UM componente, quatro traços: `lamina`, `haste`, `adaga`, `pesado`,
no esmalte de quem golpeia), `Projetil`, `Conjuracao` (`queda`, `raio`,
`broto`, `bencao`, `elo`, tudo em latão) e `VeuDeNevoa`. Dezessete arquivos
de efeito saíram, e com eles ~110 literais de cor; quem desenha hoje é
`animations/CamadaDeEfeitos.tsx`, uma camada só, no lugar de quinze
ramificações dentro do `HexMap`.

### O QUADRO CONGELADO: como se olha uma animação de 120ms

Print não serve: `page.screenshot` leva mais tempo do que o efeito dura, e a
folha de contato (§11) mede desenho PARADO. O que serve é serializar o SVG do
tabuleiro no meio da animação — o framer-motion escreve estilo inline, então
o quadro serializado guarda o instante exato — e renderizar a tira depois,
lado a lado, por milissegundo.

Foi assim que apareceram as três coisas que nenhum teste pegaria, e que o
olho sozinho também não pegava:

- o **anel de impacto** nascia em `scale 0.35`, ou seja, DENTRO da medalha da
  peça: o impacto existia e não se via;
- a **flecha** tinha haste de 0,3 de casa e ponta de 7px — lia como poeira,
  justamente no ápice do arco, que é o ponto mais longe dos dois olhos que a
  seguem;
- o **corpo não caía**. `quedaDeCorpo` existia em `motion.ts` e nenhum
  componente a usava; ligada, o framer-motion escrevia `opacity="0"` como
  ATRIBUTO no SVG em vez de animar, porque `initial` só vale na MONTAGEM e o
  grupo já estava montado desde que a peça era viva. Hoje ele remonta por
  `key`, e o corpo tomba, encolhe e some em 320ms.

Efeito e corpo se dizem no nó — `data-efeito`, `data-variante`, `data-corpo`
—, como a casa, a peça e o realce já se diziam. O navegador é o árbitro desta
parte do projeto, e árbitro precisa conseguir ler o que está vendo.

---

## 9-A. A marca: o campo, a coroa e a palavra

O logo era `hexum.png`: 8,9 MB, 2816×1536, **mais pesado do que todo o resto do
`dist/` somado** — e pintado no par de cor de jogador que a Fase 7.0 aposentou
(verde e roxo), ou seja, a porta de entrada do jogo contradizia o azul e o
vermelho do tabuleiro. Um raster desse tamanho também não serve ao que um logo
precisa servir: não dá favicon de 16px e não dá ícone de loja de 1024px sem
duas exportações separadas, que é como a marca passa a existir em três lugares.

Hoje é vetor, e sai de um lugar só:

| Arquivo | O que guarda |
| --- | --- |
| `art/marcaCaminhos.ts` | a GEOMETRIA, sem React e sem cor: `campoDaMarca()`, `coroaDaMarca()`, `vazioDaMarca()` e `faviconSvg()` |
| `art/Logotipo.tsx` | `MarcaHexum` (só a marca) e `Logotipo` (o lockup: marca, régua e palavra) |
| `scripts/marca.mjs` | `npm run marca` — escreve `public/favicon.svg`, a folha da marca (`--olho`) e os ícones de loja (`--loja`) |

A marca são três peças, e cada uma repete uma regra que o jogo já usa:

- **O campo** é o hexágono chanfrado a 30° — o mesmo `pontosHexagonoChanfrado`
  do tile, com o chanfro do tile. A silhueta do logo é a silhueta do tabuleiro.
- **A coroa** é o Rei: três pontas, faixa e joia. É a peça que decide a partida
  (a condição de vitória principal), então é ela que vira marca.
- **Os vazios são BURACO, não mancha**: a ranhura da faixa e a joia da coroa
  são subcaminhos `fillRule="evenodd"`, pela mesma razão que o elmo e o capuz
  deixaram de ser `fill="#000"` por cima na 7.4 — sobrevivem à silhueta, e no
  favicon chapado continuam legíveis.

E a palavra é **Cinzel 700 de verdade**, não contorno convertido: a fonte está
no repositório e é a display do projeto, então o lockup escala sem segunda
cópia da letra e sem um formato a mais para manter.

### O primeiro desenho lia como MONTANHAS

A primeira coroa tinha vales rasos, pico central muito mais alto e faixa quase
invisível: a 32px era uma cordilheira dentro de um hexágono. O que consertou
foram três coisas, nesta ordem: os vales descem até o topo da faixa (e não até
meia altura); a faixa subiu de 8 para 23 de altura e ganhou ranhura e joia, que
é o que diz "isto é metal trabalhado" e não "isto é relevo"; e a escala passou
por 1,25 e 1,32 até parar em **1,14**, que é onde a coroa deixa de encostar na
aresta do campo. Conferido a 128/64/32/20px e em silhueta, na folha da marca.

### A rede

`art/marca.test.ts` cobra quatro coisas, e a primeira é a §3.2 do `CLAUDE.md` em
forma de desenho: **o `public/favicon.svg` versionado tem que ser exatamente o
que o código gera**. Marca em dois lugares é a mesma forma de bug do artefato em
cinco lugares — some um, o outro segue mentindo. Além disso o teste cobra que
toda aresta da coroa esteja em `ANGULOS` (o desenho obedece à grade de 30°, como
o resto), que o desenho caiba dentro do campo, e que o arquivo fique abaixo de
1,2 kB.

Os ícones de loja **não são versionados**: a fase existiu para tirar raster do
repositório, e ícone de loja é entregável de publicação, não asset do app. São
gerados sob demanda do mesmo vetor, quadrados e opacos (alfa no canto é recusa
na App Store e moldura branca no Play), com a marca a 82% da tela — a margem que
sobrevive ao recorte redondo do Android e ao canto arredondado do iOS.

---

## 9-B. O efeito é DADO: um campo, dois mapas e uma lente

A §9 definiu o vocabulário (cinco primitivas) e o orçamento (os tetos). Faltava
dizer **quem escolhe** qual primitiva desenhar, e a resposta estava espalhada:

- o store tinha **quinze campos** de efeito (`activeProjectile`,
  `activeThrust`, `activeCleave`, `activeOverheadSlash`, `activeShadowSlash`,
  `activeArcaneExplosion`, `activeMeteor`, `activeTransfusion`,
  `activeAuraRunica`, `activeDivineBlessing`, `activeFuryPulse`,
  `activeMistImpact`, `activeWindTrail`, `activeEarthRoots`,
  `activeWallFormation`), e **cinco deles desenhavam exatamente o mesmo
  `Conjuracao variante="bencao"`**;
- a escolha por classe era uma cadeia de `if (unitClass === …)` escrita **duas
  vezes**, idêntica — uma para a jogada local e outra para repetir a jogada do
  adversário no PvP;
- a escolha por carta era uma cadeia de nove `else if` de um lado e, do outro,
  um `Record<string, string>` com **nomes de campo do store como texto**.

É a mesma forma do bug que o `passives` resolveu nos artefatos, o
`cardGlyphMap` nos glifos de carta e o `cartaDados.ts` nas cartas: aparência
cravada em código, em mais de um lugar, sem nada que cobre a igualdade. Aqui o
custo era específico — a lista de limpeza dos campos era escrita à mão, com
nove dos quinze, e esquecer um ali deixa o efeito **preso na tela para
sempre**, sem erro de tipo e sem erro de execução.

Hoje o store tem **um** campo, `efeitoAtivo`, e quem escolhe é dado:

```ts
// art/efeitoMap.ts
EFEITO_DE_ATAQUE: Record<UnitClass, Desenho>   // Arqueiro → projetil
EFEITO_DE_CARTA:  Record<string, Desenho>      // spl_muralha → conjuracao:broto
```

`Desenho` é a primitiva mais a variante, e nada além disso — é a mesma ideia de
`glyphMap` (classe → glifo) e `cardGlyphMap` (id → glifo), aplicada ao
movimento. Trocar o efeito de uma classe é trocar **uma linha**, e os dois
caminhos (local e PvP) mudam juntos porque leem o mesmo mapa. Há teste que
cobra: toda classe tem traço, todo feitiço que toca o tabuleiro desenha algo,
o mapa não inventa carta que não existe, e o número de cartas que dividem o
mesmo desenho está **travado em teste** — crescer a repetição passa a exigir
uma decisão, não um descuido.

### A lente: `?lento=N`

Animação de 120ms não se olha em print (§11), e o quadro congelado serve para
medir, não para julgar. Para julgar é preciso **ver no jogo**, e por isso
existe a câmera lenta: `?lento=4` na URL (ou `localStorage.hexumLento`)
multiplica todo prazo de apresentação por 4. Medido no navegador: o corte fica
120ms na tela em velocidade normal e 466ms com a lente.

Duas regras: a lente multiplica `dur()`, **não** `DURACAO` — o orçamento
continua cobrando os valores de verdade, senão bastaria olhar devagar para o
teto subir; e ela não existe fora do navegador (`LENTIDAO === 1` no Node),
para não contaminar a suíte.

### E o resto do tempo, que não é animação

Nem toda espera é desenho: o auto-pass, o gatilho do turno da IA, a saída da
sala, a tela de fim. Esses prazos viraram `RITMO`, no mesmo `motion.ts`, mas
**fora do orçamento** de propósito — não é animação, é ritmo de jogo. O que
fecha a porta é a varredura: `setTimeout` com número cravado reprova. Dez
desses literais existiam no caminho dos feitiços (`800`, `1000`) e travavam o
tabuleiro por quase o dobro do tempo que o desenho durava.


## 10. Ferramentas e pipeline

**Desenhar:** Figma (de graça, com componentes e variantes — o que importa aqui)
ou Inkscape / Affinity Designer. O que não pode é desenhar em raster: Photoshop
e Procreate produzem o problema que acabamos de tirar.

**O fluxo:**

1. Desenhe na grade de 24, com a régua nos ângulos permitidos.
2. Achate tudo (`flatten`) — nada de grupo, máscara ou efeito vivo no export.
3. Exporte SVG e passe no **SVGO** (`npx svgo --multipass`).
4. Troque toda cor por `currentColor`.
5. Cole o caminho em `art/UnitGlyph.tsx`. **Orçamento: ≤ 30 caminhos por peça.**
6. Rode a folha de contato (§11) e olhe.

**O que nunca entra:** `<filter>`, `<feGaussianBlur>` e sombra dentro do glifo.
São o que faz SVG ficar lento quando há quatorze deles na tela ao mesmo tempo.

---

## 11. Como se verifica que está bom

Quatro testes, e os três primeiros são de olho:

1. **Teste de 32px.** Monte a folha de contato com todos os glifos lado a lado,
   a 96 / 32 / 20px. Se duas peças se confundem a 32, o desenho está errado —
   não a tela.
2. **Teste de silhueta.** A mesma folha, tudo em preto chapado sobre claro. É a
   prova real: silhueta que não identifica a classe não se conserta com detalhe.
3. **Teste de tabuleiro cheio.** Catorze peças, badges, realce e um feitiço
   ativo. É onde o estilo morre, não no ícone isolado.
4. **Contraste.** Texto ≥ 4.5:1. Realce de casa distinguível em escala de
   cinza — se sumir, o sinal estava dependendo só de matiz.

O script está no repositório desde a 7.4: **`npm run arte`**
(`client/scripts/folhaDeContato.mjs`). Ele escreve `client/arte/` — HTML e PNG,
fora do git, porque versionar raster de arte é reabrir a dívida 2.

Ele lê os glifos do **código**, por Vite em `middlewareMode` + `ssrLoadModule`:
o mesmo pipeline do app, mesmo tsconfig, mesmos plugins. Não existe segunda
cópia dos caminhos, e há teste que falha se alguém colar um `d="M…"` lá dentro
— uma folha com a própria cópia do desenho mente exatamente quando mais
importa, logo depois de alguém mexer num glifo.

```bash
npm run arte                     # HTML + PNG em client/arte/
npm run arte -- --saida /tmp/x   # outro diretório
npm run arte -- --sem-png        # só o HTML, sem precisar de Chromium
```

A folha tem duas partes. A tabela é o **teste de 32px** (cada classe nos três
tamanhos, em esmalte dos dois lados e em silhueta) e serve para julgar peça a
peça. A **fila de confusão** é a que decide: todas as classes lado a lado, sem
rótulo, em silhueta. Na tabela o olho já sabe o que está vendo antes de olhar;
na fila, não.

---

## 12. O que a Fase 7.0 já deixou pronto

- `client/src/art/tokens.ts` — paleta, o corte, a grade. Fonte única.
- `client/src/art/UnitGlyph.tsx` — os nove glifos, provisórios, recoloríveis.
- `client/src/art/glyphMap.ts` — classe → glifo, como dado.
- `client/src/art/motion.ts` — o interruptor de animação.
- `client/src/art/arte.test.tsx` — 15 testes: toda classe desenha, nada crava
  cor, nenhum raster de unidade volta, e desligar animação não muda uma regra.
- Os gradientes de medalha e o `--p1-hex`/`--p2-hex` do CSS agora leem dos
  tokens: acabou o jogo com dois pares de cor de jogador.
- `dist/`: **19 MB → 9,6 MB** (e → **0,98 MB** na 7.8).
