# Progressão Single-Player — Hexum

Resposta à pergunta "como seria a progressão num jogo single player", escrita
sobre o que o repositório realmente tem hoje. Não é plano fechado: é o desenho
que o código suporta, com o preço de cada parte medido onde dava para medir.

---

## 1. O inventário real

O que existe para progredir *em cima de*:

| Eixo | Hoje |
| --- | --- |
| Classes | 7 (Rei, Clérigo, Cavaleiro, Lanceiro, Arqueiro, Alquimista, Assassino) |
| Heróis | 14 nomes próprios sobre essas classes (`HERO_POOL`) |
| Feitiços | 11 (`SPELL_REGISTRY`) |
| Artefatos | 10 (`ARTIFACT_REGISTRY`) |
| Baralho | 20 cartas: 12 heróis fixos + 4 artefatos e 4 feitiços sorteados |
| Tabuleiro | 1, raio 3, 37 casas |
| Dificuldade | 3 (busca em profundidade 2 / 3 / 4 — 9ms / 92ms / 644ms por jogada) |
| Modos | Partida contra a IA, Sandbox, PvP |

E um detalhe que decide quase tudo abaixo: **o baralho agora é parâmetro**
(`createInitialState(recipes)`, `DeckRecipe`), não constante do motor. Antes
desta mudança nenhuma progressão era possível sem mexer no `gameEngine`.

---

## 2. O que progressão NÃO pode ser aqui

Vale dizer primeiro, porque elimina a maior parte do que se costuma fazer:

**Não pode ser poder acumulado.** "Suba de nível e seu Cavaleiro ganha +2 de
ataque" quebra o jogo de duas maneiras. Primeiro, a eval da IA pesa classe por
`CLASS_WEIGHTS` — um Cavaleiro mais forte continua valendo 1300 para ela,
então ela joga contra uma peça que não existe. Segundo, não há ninguém para
impressionar: contra IA, mais poder é só a partida ficando mais fácil, que é o
oposto de progressão.

**Não pode ser desbloquear a inteligência da IA.** A dificuldade já é um
seletor no menu e tem que continuar sendo: esconder os níveis atrás de vitórias
obriga quem joga bem a passar pelo nível fácil, e esconder o fácil atrás de
derrotas é humilhação com passos extras.

**Não pode ser grind de moeda.** Economia de jogo existe para distribuir
escassez entre jogadores. Num jogo single-player de bolso ela só adiciona
espera.

O que sobra, e é o certo para este jogo: **progressão é VARIEDADE liberada em
ordem de complexidade.** Não fica mais forte — fica mais complicado, e o jogador
vira melhor nele.

---

## 3. O desenho

### 3.1 Campanha: cada combate ensina uma regra

Uma sequência de combates fixos, não aleatórios. Cada um é definido por três
coisas que o motor já aceita ou aceita com pouco: a **receita de baralho** dos
dois lados, a **profundidade de busca** do adversário, e as **unidades
iniciais**.

O valor não está na dificuldade crescente — está em cada combate isolar uma
mecânica. Esboço de doze, na ordem em que as regras se explicam:

| # | Isola | Como |
| --- | --- | --- |
| 1 | Mover e atacar | Rei + 2 Lanceiros de cada lado, sem cartas, IA em profundidade 2 |
| 2 | Alcance | Jogador com Arqueiros, IA só com Lanceiros |
| 3 | Trajetória | A Muralha entra; o Arqueiro passa por cima da tropa e não da Muralha |
| 4 | Mana e invocação | Baralho só de heróis, 3 cartas |
| 5 | Artefatos | Baralho de heróis + 4 artefatos |
| 6 | Feitiços de dano | Cataclismo e Cadeia de Relâmpagos |
| 7 | Cura e conversão | Clérigo dos dois lados |
| 8 | Medo e provocação | Coroa do Regente no lado da IA |
| 9 | O relógio | 2 min em vez de 5 |
| 10 | Limite de mão | Baralho barato: a mão enche e o descarte morde |
| 11 | Baralho vazio | Baralho de 10 cartas dos dois lados |
| 12 | Tudo | Baralho padrão, IA em profundidade 4 |

Isso resolve de graça um problema que o tutorial de seis telas não resolve:
seis telas ensinam o vocabulário, não o jogo. Uma mecânica só é aprendida
quando o jogador perde por ela uma vez.

**Custo:** o motor precisa aceitar unidades iniciais e tempo de relógio como
parâmetros, do mesmo jeito que acabou de aceitar o baralho. É a mesma forma de
mudança, e o `createInitialState` já virou a porta de entrada certa. Estimo a
peça de motor pequena; o trabalho de verdade é desenhar e balancear os doze
combates, que é jogo, não código.

### 3.2 A moeda é CARTA, e o preço é desbloqueio único

Terminar um combate libera uma carta para o baralho livre. O jogador escolhe
quais 20 cartas leva para a partida avulsa — é aí que a progressão vira
decisão, não acúmulo.

Isto é exatamente o que `DeckRecipe` tornou possível, e nada mais além disso é
preciso no motor. O desbloqueio é um conjunto de ids no perfil; a tela de deck
monta uma receita a partir dele; a receita entra em `createInitialState`.

**Guarda obrigatória:** `validateRecipe` tem que ser chamado com a receita que a
tela montou, não com a confiança de que ela montou certo. Baralho impossível
precisa falhar na montagem, com a tela ainda aberta — foi para isso que ele
existe.

### 3.3 Desafios diários, se quiser retenção

Um combate por dia gerado de semente fixa pela data: mesma semente para todo
mundo, sem servidor nenhum. É o único item desta lista que dá retorno de
retenção por quase nada de trabalho — a geração é uma receita de baralho e
uma posição inicial sorteadas de um gerador semeado pela data.

A porta para isso já existe por outro motivo: `setRng` (`shared/src/rng.ts`),
que está lá para o determinismo da busca. Falta só o gerador semeado em si —
`rng()` padrão é `Math.random`, que não aceita semente.

### 3.4 Onde o perfil mora

`localStorage`, e só. O jogo não tem servidor autoritativo (dívida 1 do
CLAUDE.md), e o usuário não tem plano Blaze — então perfil em Firestore seria
um perfil que o próprio cliente escreve, ou seja, a mesma confiança do
`localStorage` com latência a mais e uma conta a mais para criar.

Há um precedente pronto no repositório: `store/firstRun.ts` guarda
`hexum-tutorial-v1` com **todo acesso em try/catch**, porque o acessor *lança*
em aba anônima. O perfil deve seguir o mesmo formato, com chave versionada
(`hexum-perfil-v1`), e o jogo precisa abrir normalmente quando a leitura falha:
quem joga em aba anônima perde a progressão, não o jogo.

Ranking online continua dependendo da dívida 1 e não se resolve antes dela.

---

## 4. O preço escondido de "várias cartas como no Magic"

Esta é a parte que é fácil subestimar, e é a mais importante deste documento.

Adicionar carta tem **três** custos, e o terceiro não é óbvio:

1. **A carta em si.** Entrada no `CARD_POOL` e um handler no `SPELL_REGISTRY` ou
   `ARTIFACT_REGISTRY`. É barato, e o catálogo único foi arrumado justamente para
   isso: `cardPool.test.ts` já falha se uma carta entrar no catálogo sem handler
   ou um handler ficar órfão.

2. **A arte.** Fora do escopo deste documento, mas é o custo visível.

3. **A IA entender a carta.** `evaluateState` é escrita à mão sobre material, HP
   e posição. Uma mecânica que ela não pontua é uma mecânica que ela **não
   joga** — e, pior, contra a qual ela não se defende. Hoje isso já acontece, e
   em cheio: `calculateSideValue` (linhas 120–196 de `aiEngine.ts`) não lê
   `buffs` **nenhuma vez**. Escudo, Medo, Veneno, Atordoamento, Enraizamento e
   Invulnerabilidade valem exatamente zero para a avaliação. Eles aparecem no
   `stateKey` (a tabela de transposição os distingue) e no ordenamento de
   jogadas, mas não na nota — a busca enxerga a consequência deles só quando
   vira HP perdido alguns plies à frente, e nunca quando ela mesma poderia
   causá-los.

   E o termo novo tem que ser calculado para **os dois lados dentro de
   `calculateSideValue`**, ou a eval deixa de ser soma-zero e a busca passa a
   preferir o lado de quem está avaliando. Há teste para isso, e ele vai pegar
   quem esquecer.

A conclusão prática: **o modelo Magic funciona neste jogo, mas carta nova custa
eval, não só arte.** Um conjunto de 40 cartas mecanicamente parecidas com as
atuais (dano, cura, buff de atributo) é barato, porque a eval já pontua o que
elas fazem. Um conjunto de 40 cartas com mecânicas *novas* (negação, cópia,
reposicionamento, carta que muda regra de turno) custa uma rodada de
balanceamento de eval por mecânica, medida em auto-jogo, e não entregar essa
rodada significa lançar uma expansão que a IA não sabe jogar.

A ordem barata, então: **expansão de números antes de expansão de mecânicas.**

---

## 5. O que eu faria, em ordem

Ordenado por retorno sobre esforço, e não por ambição:

1. **Tela de construção de deck sobre a receita.** O motor já aceita; falta a
   tela. Transforma as 21 cartas existentes em decisão, que é o maior ganho de
   profundidade disponível sem nenhuma carta nova. Esta é a primeira coisa.
2. **Campanha de doze combates.** Precisa de unidades iniciais e relógio como
   parâmetro — a mesma forma de mudança que o baralho acabou de receber.
3. **Perfil local versionado** (`hexum-perfil-v1`), nos moldes de `firstRun.ts`.
4. **Desafio diário por semente de data.** Barato, usa o `rng()` que já existe.
5. **Expansão de cartas**, começando pelas que a eval já entende.
6. **Ranking**, que não se resolve antes da dívida 1.

O que eu **não** faria: níveis, atributos acumuláveis, moeda, loot aleatório,
energia, e desbloquear dificuldade.

---

## 6. Resumo em uma frase

Progressão aqui é **o jogador ganhando vocabulário e opções**, não o exército
ganhando atributo — e a peça que faltava para isso existir no código já entrou:
o baralho virou parâmetro.
