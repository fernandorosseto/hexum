# Mecânicas e a IA — o que existe, o que falta

Resposta a duas perguntas: **"o nosso jogo já funciona como Magic, com mecânicas
às quais as cartas novas pertencem?"** e **"como preparar a IA para entender
cartas novas?"**. Tudo aqui foi conferido no código, com o arquivo e a linha.

---

## 1. A resposta curta

**Metade.** Existe um sistema de mecânicas nomeadas, e ele é bom — mas está num
nível só, e é o nível de baixo. O nível de cima, que é onde uma carta de Magic
declara "eu sou Voar, eu sou Atropelar", **não existe**: lá, cada carta é um
`if` com o id dela escrito dentro do motor.

| Camada | Em Magic | Em Hexum |
| --- | --- | --- |
| Estado nomeado numa peça | Voar, Vigilância, Toque mortífero | **`Buff.type`** — 11 nomes, resolvidos num lugar só. **Existe e funciona.** |
| Carta declara a que mecânica pertence | "Esta criatura tem Voar" | **Não existe.** Cada carta é um id procurado à mão no motor. |

---

## 2. O que já é mecânica de verdade: `Buff.type`

Em `shared/src/types.ts`:

```ts
export interface Buff {
  type: 'poison' | 'burn' | 'stun' | 'shield' | 'taunt' | 'fury'
      | 'immune_ranged' | 'bleed' | 'fear' | 'invulnerable' | 'rooted';
  duration: number;
  value?: number;
}
```

Isto **é** um sistema de palavras-chave, com as três propriedades que importam:

1. **Vocabulário fechado.** O TypeScript recusa um buff que não esteja na lista.
2. **Resolvido num lugar só.** O veneno dói em `endTurn`, o escudo absorve em
   `applyFinalDamage`, o atordoamento barra em `moveTo`/`attack`. Quem concede o
   buff não precisa saber de nada disso.
3. **Qualquer carta pode conceder.** O Escudo de Carvalho empurra `shield`, a
   Aura Rúnica empurra `shield`, o Clérigo empurra `shield`. Um só mecanismo,
   três fontes.

**Consequência prática: uma carta nova que só conceda buffs que já existem custa
quase nada.** Dez cartas de "envenena por 3 turnos", "atordoa", "dá escudo de 2",
em dez custos e alcances diferentes, são dez entradas de catálogo e zero linha
de regra nova. Essa é a expansão barata, e é por aí que se começa.

Duas observações pequenas, para não tropeçar: `fear` está no tipo mas **nada no
motor cria esse buff** — o medo é calculado por `getFearStatus` a partir da aura
do Rei, não guardado na unidade. E `fury` mexe em `unit.attack` direto, então
expira devolvendo o valor em `endTurn`; mecânica nova que altere atributo
precisa do mesmo par.

---

## 3. O que não é mecânica: a carta em si

Aqui está o problema, e ele é maior do que parece.

### 3.1 Artefato: seis dos dez não tinham efeito nenhum · **corrigido**

> **Estado atual:** o efeito passivo passou a ser **declarado na carta**
> (`passives` em `shared/src/cardPool.ts`) e lido por uma função só
> (`shared/src/artifactEffects.ts`). O diagnóstico abaixo é o que havia antes;
> o fecho da seção registra o que ficou no lugar.

`shared/src/artifactHandlers.ts`:

```ts
const PassiveOnly: ArtifactHandler = {
  onEquip() { /* Efeito passivo — verificado em ataque/movimento */ }
};
```

Seis artefatos apontam para esse nada. O efeito deles mora **espalhado pelo
motor**, procurado pelo id:

```
gameEngine.ts:682         includes('art_arco')    → +1 alcance
gameEngine.ts:683         includes('art_anel')    → +1 alcance (Alquimista/Clérigo)
gameEngine.ts:560         includes('art_corcel')  → +1 movimento
gameEngine.ts:851         includes('art_tomo')    → +1 cura
gameEngine.ts:917         includes('art_coroa')   → raio 2 de medo
unitBehaviors.ts:67       includes('art_adagas')  → +1 dano real
unitBehaviors.ts:468      includes('art_anel')    → raio 2 de explosão
getValidAttackTargets:28  includes('art_arco')    → +1 alcance (de novo, na UI)
```

São **17 ocorrências de `includes('art_…')` em 4 arquivos** — `gameEngine.ts`
(10), `unitBehaviors.ts` (4), `getValidAttackTargets.ts` (2) e até `aiEngine.ts`
(1, o alcance do Anel no ordenamento de jogadas). "Dar +1 de alcance" não é uma
mecânica do jogo: é o texto `art_arco` escrito em dois lugares — e o Anel do
Arquimago, em cinco.

Um artefato novo que desse +1 de alcance **não poderia reaproveitar nada** —
seria `includes('art_novo')` nas mesmas duas linhas, e quem esquecesse a segunda
reabriria exatamente o bug que a regra de ouro §3.2 existe para impedir (regra
só no helper de UI, motor ignorando).

#### O que ficou no lugar

O passivo mora na carta, em `shared/src/cardPool.ts`:

```ts
art_arco:   passives: [{ mods: { attackRange: 1 } }]
art_anel:   passives: [{ mods: { attackRange: 1 }, classes: ['Alquimista', 'Clerigo'] },
                       { mods: { healRange: 1, splashRadius: 1 } }]
art_corcel: passives: [{ mods: { moveRange: 1 } },
                       { flags: { immuneToConversion: true }, classes: ['Cavaleiro'] }]
```

e quem lê é `shared/src/artifactEffects.ts`, com duas funções:

```ts
artifactMods(unit): Required<ArtifactModifiers>   // soma os números, filtrando por classe
artifactHas(unit, flag): boolean                  // consulta uma bandeira
```

Motor, helper de UI e IA passaram a chamar as mesmas duas. `includes('art_…')`
não existe mais em código — as 17 ocorrências viraram 0.

Dois efeitos colaterais que valem registro:

- **O artefato virou dado.** `artifactEffects.test.ts` registra um artefato
  inédito em tempo de execução e ele concede +2 de alcance **sem uma linha de
  motor tocada**. É o teste que impede a regressão: se alguém voltar a cravar um
  id, ele falha.
- **Achou uma divergência da §3.2 que estava viva.** O bloqueio de caminho do
  Lanceiro existia só em `validateMove`, não em `isValidMovePosition`: com o
  Corcel de Guerra (movimento 2) e um inimigo no meio, a UI acendia a casa e o
  motor recusava o clique depois — a mesma forma do realce fora do tabuleiro.
  Medido em auto-jogo: **10 de 5589 ofertas de movimento eram ilegais (0,18%);
  depois da correção, 0 de 8194 (0,00%)**. Como o realce e a geração de jogadas
  da IA leem a mesma função, era também jogada ilegal ocupando vaga no corte de
  `ROOT_BREADTH`.

### 3.2 Feitiço: o handler é livre, e isso tem um preço

`SpellHandler` é `execute(state, playerId, targetHex)` — código arbitrário. Isso
é ótimo para expressividade e péssimo para qualquer coisa que queira *entender*
a carta sem executá-la. E a IA é exatamente isso.

---

## 4. Por que a IA não entendia carta nova — duas falhas, não uma

### 4.1 Ela não sabia ONDE mirar · **corrigido**

`getPossibleActions` tinha uma **terceira** lista de ids cravada, desta vez
dentro da própria busca:

```ts
const harmful = ['spl_raio', 'spl_transfusao', 'spl_meteoro', 'spl_raizes'];
const helpful = ['spl_aurarunica', 'spl_nevoa', 'spl_passos', 'spl_bencao', 'spl_furia'];
```

Carta que não estivesse em nenhuma das duas caía no ramo de casa vazia. Ou seja:
**um feitiço de dano novo seria mirado no chão**, e a IA nunca o jogaria direito
— sem erro, sem aviso, só uma carta que a IA parece não saber usar.

**Corrigido:** o alvo virou dado da carta (`CardDefinition.targeting`:
`'enemy' | 'ally' | 'empty'`), e a busca lê dele. Há teste que registra um
feitiço que a busca nunca viu e exige que ele seja mirado certo — sem editar a
IA.

### 4.2 Ela não sabia o que o efeito VALIA · **corrigido**

`calculateSideValue` não lia `buffs` **nenhuma vez**. Escudo, Veneno,
Atordoamento, Enraizamento, Fúria, Provocar, Imunidade a distância e
Invulnerabilidade valiam **exatamente zero** para a avaliação. Eles apareciam no
`stateKey` (a transposição os distinguia) e no ordenamento de jogadas — nunca na
nota.

O efeito disso é mais forte do que "a IA subestima buff": **a IA não joga o que
não pontua.** Atordoar o Cavaleiro inimigo e não fazer nada valiam o mesmo, logo
a busca preferia o que fosse mais barato. E ela também não se *defendia*: estar
envenenada não piorava a nota dela.

**Corrigido:** `buffsValue(unit)`, somado dentro de `calculateSideValue` para os
dois lados (soma-zero; há teste). Cada buff é precificado no que faz
mecanicamente, **em HP da própria unidade**, e a eval já sabe quanto vale 1 HP
(`valor da classe × 0,7 ÷ maxHp`, a mesma fração do termo de material).

### E aqui a medição desmentiu a expectativa

A expectativa era que isso deixasse a IA mais forte. **Em peso cheio, deixa mais
fraca.** Três duelos de 200 partidas, profundidade 3, lado alternado, árbitro
único, contra a mesma eval sem termo de buff nenhum:

| Versão | Taxa de vitória | |
| --- | --- | --- |
| Peso cheio, escudo somando a cadeia de decaimento | 45,5% | IC95 38,6–52,4 |
| Peso cheio, escudo corrigido, fúria/provocar a zero | **43,0%** | IC95 36,1–49,9 |
| **Peso 0,25**, o mesmo termo | **50,5%** | IC95 43,6–57,4 |

O segundo intervalo **não inclui 50**: é piora de verdade, não ruído. Duas
causas plausíveis, e as duas apontam para magnitude:

- **A IA passa a evitar interagir com unidade com buff.** Em peso cheio um
  veneno de 3 turnos vale 336 numa peça de 800. A peça envenenada "já está
  morrendo", então a busca não a termina; a peça com escudo vale mais, então a
  busca não a ataca — e atacar é exatamente como se tira o escudo.
- **Ordenação aqui é corretude, não velocidade.** `search` corta em
  `INNER_BREADTH` **depois** de ordenar, então jogada mal ordenada não é
  avaliada por último: é descartada. Um termo grande reembaralha quem sobrevive
  ao corte.

A 0,25 o termo é **neutro em força** e entrega o que se queria dele: carta nova
que conceda um buff existente passa a ser entendida pela eval. Não é ganho de
força — é a porta que faz mecânica valer para a IA, aberta sem custo. Subir o
peso exige medir de novo.

---

## 5. Então, como preparar a IA para cartas novas

Por ordem de retorno. Os três primeiros já estão feitos.

1. ~~**Alvo declarado na carta.**~~ **Feito.** `targeting` no catálogo.
2. ~~**Eval que lê buffs.**~~ **Feito**, a peso 0,25 e medido — neutro em força,
   não ganho. Ver a tabela acima antes de mexer no peso.
3. ~~**Efeito declarado, no lugar de `PassiveOnly`.**~~ **Feito.** Os 17
   `includes('art_…')` viraram `passives` na carta — `{ attackRange: 1 }`,
   `{ moveRange: 1 }`, `{ healPower: 1 }` — lidos por `artifactMods` e
   `artifactHas` em `shared/src/artifactEffects.ts`. Artefato novo é dado puro,
   a UI e o motor leem do mesmo lugar por construção, e a §3.2 das regras de
   ouro deixou de ser algo que se precisa lembrar aqui. Ver §3.1.
4. **Mecânicas nomeadas acima do buff**, se um dia fizerem falta: `Lifelink`,
   `Trample`, `Deathtouch`. Só vale a pena quando houver três cartas querendo a
   mesma, e aí o lugar é o `Buff.type`, que já é esse sistema.

### A regra que fica

> **Carta nova que só conceda buff existente: grátis — a IA já entende.**
> **Carta nova com mecânica nova: a IA não a entende até que
> `calculateSideValue` saiba pontuá-la, e o termo tem que ser calculado para os
> DOIS lados, senão a eval deixa de ser soma-zero.**

É esse o custo real de "muitas cartas como no Magic", e ele não é arte: é uma
rodada de balanceamento de eval por mecânica nova, medida em auto-jogo. Carta
que reusa mecânica existente não paga nada disso.
