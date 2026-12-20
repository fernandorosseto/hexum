# Plano de Lançamento — Hexum

> **Para quem vai executar (humano ou IA):** este documento é autossuficiente.
> Ele nasceu de uma auditoria do código feita em 2026-12-20, sobre o commit
> `d6d0b77`, procurando uma coisa só: **o que um desconhecido encontra na
> primeira partida**. Não é lista de desejos — é lista de defeitos, cada um com
> o arquivo, a linha e o porquê.
>
> **Antes de escrever a primeira linha de código, leia o [`CLAUDE.md`](./CLAUDE.md)
> inteiro**, com atenção especial à §3 (regras de ouro) e à §4 (armadilhas). A
> §4 não é documentação: é a lista dos defeitos que já voltaram uma segunda vez
> neste repositório. Para cada área que você for tocar, leia também a entrada de
> mesmo título em [`Armadilhas.md`](./Armadilhas.md) — a §4 diz *o quê*, o
> `Armadilhas.md` diz *por quê*.

---

## 0. O mínimo que você precisa saber do projeto

Jogo de estratégia tática por turnos em tabuleiro hexagonal de 37 casas.
Monorepo npm workspaces:

| Pacote | Conteúdo |
| --- | --- |
| `shared/` | Motor isomórfico em TS puro (regras, hex math, feitiços, IA). Sem build próprio — consumido como fonte. |
| `client/` | SPA Vite + React 19 + Zustand + Framer Motion + Tailwind v4. |

**O PvP não tem servidor.** Roda direto do cliente sobre Firebase (Auth anônima
+ Firestore): cada cliente resolve a própria jogada e publica o `GameState`
inteiro num documento de `lobbies/{id}`, e o adversário recebe por
`onSnapshot`. Isso é dívida conhecida e deliberada (`CLAUDE.md` §7, dívida 1) —
**nenhuma tarefa deste plano tenta consertá-la**, e nenhuma deve depender de
Cloud Functions: o dono do projeto **não tem plano Blaze**.

### Comandos (todos a partir da raiz)

```bash
npm install
npm run dev          # servidor de desenvolvimento
npm run build        # tsc -b && vite build
npm run typecheck    # tsc -b
npm run lint         # ESLint — está em ZERO, e tem que continuar
npm test             # 322 testes em shared + 413 em client
npm run test:rules   # firestore.rules no emulador (precisa de Java, roda offline)
npm run pvp          # UMA PARTIDA PVP INTEIRA contra os emuladores, dois
                     # navegadores, dois logins anônimos. Precisa de Java e do
                     # Chromium do Playwright. Roda no CI a cada push.
npm run cliques      # "o que recebe clique recebe mesmo", nos 4 tamanhos de tela
npm run arte         # a folha de contato (o olho oficial do projeto)
npm run marca        # regrava o favicon a partir do vetor único da marca
```

`?lento=4` na URL roda a apresentação em câmera lenta — é assim que se olha um
efeito de 120ms, nunca em print.

### As três regras que mais se quebram aqui

1. **Regra de jogo muda em `shared/`, nunca no cliente.** O `client/` orquestra
   chamadas e animações.
2. **Campo novo no `GameState` precisa entrar em `cloneGameState()`**
   (`shared/src/gameEngine.ts`). Quem esquece perde o campo no primeiro redutor.
3. **Nenhum arquivo de `art/`, `ui/`, `animations/` ou o `App` nomeia cor.** A
   aparência sai de `client/src/art/tokens.ts`, via `varTema(...)`. Há varredura
   automática (`client/src/ui/superficie.test.ts`) que reprova cor literal.

---

## 1. Visão geral: o que entra e em que ordem

| # | Tarefa | Por que bloqueia | Estimativa |
| --- | --- | --- | --- |
| **A** | O adversário some e o outro espera para sempre | É o pior: a partida trava sem mensagem, sem botão, sem fim | 1 a 1,5 dia |
| **B** | Atualizar a página perde a partida, sem volta | No celular o navegador mata aba em segundo plano o tempo todo | 1 dia |
| **C** | Tela branca sem explicação (não existe `ErrorBoundary`) | Qualquer exceção de React apaga a tela e não diz nada | 2 a 3 horas |
| **D** | O `index.html` tem sete linhas | Link colado no WhatsApp/Discord não mostra nada | 2 a 3 horas |

**Ordem recomendada: C → A → B → D.** O C é o mais barato e é a rede que pega
qualquer coisa que o A e o B quebrarem enquanto você trabalha. O D é
independente e pode ser feito por outra pessoa em paralelo.

Depois do bloco acima, as duas tarefas que **não** bloqueiam o lançamento estão
na §7 deste documento (revanche e recolhimento de lixo) e a dívida maior
(esconder a mão do adversário) está na §8.

---

## 2. Tarefa A — O adversário some e o outro espera para sempre

### 2.1 O defeito, exatamente

`client/src/hooks/useMultiplayer.ts` tem **203 linhas e nenhum temporizador**.
Não existe presença, não existe vigia, não existe "o adversário saiu".

E o relógio de xadrez **não salva**. Em `client/src/store/gameStore.ts`, dentro
de `tickClock()`, o relógio para quando não é a sua vez:

```ts
const parado =
  !state.isTimerRunning ||
  state.currentPhase === 'GAME_OVER' ||
  state.sandboxMode ||
  state.isResolving ||
  // Em PvP cada cliente só conta o próprio tempo; o relógio do
  // adversário chega pelos snapshots que ele publica.
  (state.isPvP && state.currentTurnPlayerId !== state.myRole);
```

Ou seja: **cada cliente só desconta o próprio tempo**. Se a pessoa fecha a aba
no meio do turno dela, ninguém desconta o relógio dela e ninguém publica nada.
Quem ficou olha um tabuleiro parado, para sempre.

### 2.2 Duas soluções que você vai considerar, e por que as duas estão erradas

**Heartbeat no documento da sala** (cada cliente escreve `serverTimestamp()` a
cada N segundos). Parece a resposta óbvia e **estoura a cota**. Números medidos
neste projeto: uma partida custa hoje ~137 escritas e ~270 leituras, e o teto do
plano grátis dá **146 partidas por dia**. Um heartbeat de 15s numa partida de 20
minutos são 80 escritas por jogador — 160 por partida, mais que **dobrando** o
custo. Pior: cada escrita é entregue aos dois ouvintes, somando ~320 leituras.
O vigia custaria mais que o jogo. **Não faça.**

**O relógio como vigia** (fazer o cliente que espera descontar o tempo do
adversário e declarar `timeout`). Tentador, porque não custa escrita nenhuma e
`winReason: 'timeout'` já existe. **Mas diverge.** Os dois clientes contam o
mesmo relógio com relógios de sistema diferentes e com `isResolving` diferente
(a animação de um lado pode durar mais). Se o meu cliente acha que o tempo dele
acabou e o dele não acha, eu declaro vitória e publico — e
`shouldAcceptRemoteState` (`client/src/hooks/pvpSync.ts:58`) **recusa** esse
snapshot do outro lado, porque é "escrita do adversário durante o meu turno".
Resultado: eu vejo a tela de vitória e ele continua jogando. Estado divergente é
pior que partida travada. **Não faça** — e não tente consertar afrouxando o
`pvpSync`: aquela função é a única coisa que hoje barra o adversário de escrever
"eu venci" no meio do seu turno.

### 2.3 A solução: sinal de saída + aviso local, nenhuma escrita periódica

Duas metades, nenhuma delas custando escrita recorrente.

#### A1 — Sinal de saída explícito (cobre o caso comum, barato, imediato)

Quando a aba fecha ou vai para segundo plano **de forma definitiva**, o cliente
escreve uma vez no documento da sala que saiu. O outro recebe pelo `onSnapshot`
que já está de pé e mostra na hora.

- Novo campo em `LobbyDoc` (`client/src/firebase/firestore.ts:142`):
  `saiu: 'p1' | 'p2' | null`, nascendo `null` no `createLobby`.
- Nova função ao lado de `closeLobby`, no **mesmo arquivo** — `firestore.ts` é
  onde moram as escritas de sala, e molde copiado para outro arquivo deriva do
  original sem ninguém notar (§4):
  ```ts
  export async function sinalizarSaida(lobbyId: string, papel: 'p1' | 'p2'): Promise<void>
  ```
  Um `updateDoc` só, com `{ saiu: papel }`.
- Em `useMultiplayer.ts`, um `useEffect` novo que registra o ouvinte de saída.
  **Use `pagehide` e `visibilitychange`, não `beforeunload`**: o `beforeunload`
  não dispara de forma confiável no iOS Safari nem em aba que o Android mata.
  O `visibilitychange` dispara toda vez que a pessoa troca de app, então ele
  sozinho daria falso positivo — a combinação certa é: no `pagehide` com
  `event.persisted === false`, sinaliza; no `visibilitychange` para `hidden`,
  **não** sinaliza (só o A2 cuida disso).
- `sendBeacon` **não serve** aqui, porque a escrita é pelo SDK do Firestore, não
  por HTTP cru. Aceite que a escrita pode não completar se o navegador for
  morto no meio: é exatamente por isso que existe o A2.
- Na recepção (`useMultiplayer.ts`, dentro do `subscribeToLobby`, logo depois do
  bloco de `status === 'finished'`): se `lobby.saiu` é o papel do **outro** e a
  partida não acabou aqui, põe o aviso no store.

#### A2 — Aviso local por inatividade (cobre o resto, custo ZERO)

O cliente que espera mede, **sozinho e sem nenhuma leitura do Firestore**, há
quanto tempo não chega nada do adversário. Guarde o `Date.now()` de quando o
turno passou para ele; se passar do limite, mostra o aviso.

- Dois limites, em `client/src/art/motion.ts`, na tabela **`RITMO`** (espera que
  não é animação) e **nunca** em `DURACAO` (que tem teto cobrado pelo
  `ORCAMENTO`, e número cravado em `setTimeout` é reprovado por varredura):
  ```ts
  /** Quanto o adversário pode sumir antes de a gente avisar. */
  abandonoSuspeito: 45_000,
  /** E antes de a gente OFERECER o encerramento. */
  abandonoConfirmado: 120_000,
  ```
- O relógio **continua como está**: não mexa na condição `parado` de
  `tickClock`. Esta tarefa não toca no relógio.

#### A3 — A saída: um botão, não uma decisão automática

Aqui está o truque que evita toda a divergência da §2.2: **quem encerra é a
pessoa, não o algoritmo.** O aviso oferece "Esperar" e "Encerrar partida". Se
ela encerra:

1. Uma ação nova no store — `encerrarPorAbandono()` — que põe `winner` no papel
   local e `winReason: 'abandon'`.
2. `winReason` já existe no `GameState` (`shared/src/types.ts:164`), então
   **nenhum campo novo** entra e o `cloneGameState()` não precisa mudar. Você só
   estende o tipo:
   ```ts
   // shared/src/types.ts:110
   export type WinReason = 'king' | 'deckout' | 'surrender' | 'timeout' | 'abandon';
   ```
3. Isso **quebra o typecheck de propósito** em `MOTIVO_DO_FIM`
   (`client/src/store/gameStore.ts:874`), que é um `Record<WinReason, …>`
   exaustivo — a frase nova nasce obrigatoriamente nos dois idiomas:
   ```ts
   abandon: {
     en: 'The opponent left the match.',
     pt: 'O adversário abandonou a partida.',
   },
   ```
   Esse `Record` é o mecanismo certo e já existe: **não** escreva a frase em
   outro lugar.
4. O `useEffect` das linhas 196-200 de `useMultiplayer.ts` já fecha a sala
   sozinho quando a fase vira `GAME_OVER`. Não duplique isso.
5. Se o adversário voltar depois, ele cai no caminho que **já existe** nas
   linhas 50-56: sala `finished` sem fim de jogo local → volta ao menu. Não
   invente um caminho novo.

As regras do Firestore **já permitem** o guest marcar a sala como `finished`
(`firestore.rules:139-143` autoriza qualquer participante a dar `update`, desde
que `hostId`, `guestId` e o acordo de semente não mudem). O `delete` é que é só
do host (`linha 144`) — e você não precisa dele.

### 2.4 Onde o aviso aparece

Estado de **vista**, igual a `dyingUnits` e `ultimoDetalhe`: **não** entra no
`GameState`, **não** entra em `cloneGameState()` e **não** entra no
`partialize` do `persist` (`gameStore.ts:837`).

Desenhe sobre `ui/Painel.tsx` e `ui/Botao.tsx` — as primitivas da moldura —, com
**um latão só por tela** (§4). No celular, **nada de jogo mora no meio da tela**
(§4): lá está o tabuleiro, e painel no meio come clique sem pintar um pixel. O
lugar é a faixa do rodapé, a mesma que o painel de detalhe usa.

O nó precisa poder ser lido pelo navegador: `data-abandono` entra na lista de
atributos da §4 do `CLAUDE.md`.

### 2.5 Testes

**Puros, em `client/src/hooks/` (o padrão do `pvpSync.ts`): extraia a decisão
para um módulo próprio, `abandonoDoAdversario.ts`, e teste a REGRA, não a tela.**

```ts
export type SituacaoDoAdversario = 'presente' | 'suspeito' | 'confirmado' | 'saiu';
export function situacaoDoAdversario(entrada: {
  saiuSinalizado: boolean;
  msDesdeAUltimaNoticia: number;
  ehMinhaVez: boolean;
  partidaAcabou: boolean;
}): SituacaoDoAdversario
```

Casos que precisam estar cobertos:
- sinal de saída explícito ganha de qualquer tempo → `'saiu'`;
- **é a minha vez → sempre `'presente'`**, por mais que eu demore. Este é o
  falso positivo que mais importa: quem está pensando na jogada não é quem sumiu;
- partida acabada → sempre `'presente'` (não avisa sobre quem já perdeu);
- abaixo de `abandonoSuspeito` → `'presente'`;
- entre os dois limites → `'suspeito'` (avisa, não oferece encerrar);
- acima de `abandonoConfirmado` → `'confirmado'`.

E **um teste de integração no `npm run pvp`** (`client/scripts/pvpDeVerdade.mjs`):
feche a página do guest com `page.close()` no meio do turno dele e confira que o
host vê o aviso. Esse script é o **único** lugar onde o caminho de rede do PvP é
exercitado de verdade — teste unitário não alcança isto, e foi exatamente nesse
vão que o PvP ficou quebrado desde sempre por um `undefined` em
`gameState.winner`.

### 2.6 Armadilhas desta tarefa

- **O Firestore recusa `undefined`, e recusa a escrita INTEIRA.** O campo novo
  `saiu` nasce `null`, nunca `undefined`. Todo estado que vai para o Firestore
  passa por `semIndefinidos` (`client/src/firebase/paraFirestore.ts`). Campo que
  precisa ser apagado no servidor usa `null` ou `deleteField()`.
- **Não afrouxe o `pvpSync.ts`.** Se um teste seu só passa afrouxando aquela
  função, o desenho está errado — volte à §2.2.
- **Não ponha `setTimeout` com número cravado.** Há varredura. O tempo sai de
  `art/motion.ts`.
- **Atualize `firestore.rules` e `tests/firestoreRules.test.ts`** se o campo novo
  precisar de garantia (ele não precisa de imutabilidade, mas confira que a regra
  de `update` existente não o barra — `acordoPreservado()` só olha os três campos
  do acordo, então deve passar; **prove isso com um teste**, não com leitura).

---

## 3. Tarefa B — Atualizar a página perde a partida, e não dá para voltar

### 3.1 O defeito, exatamente

No `partialize` do `persist` (`client/src/store/gameStore.ts:837-849`) estão
`matchId`, `turnNumber`, `currentPhase`, `currentTurnPlayerId`, `winner`,
`winReason`, `players`, `boardUnits`, `language`, `isVsAI`, `difficulty`,
`sandboxMode`.

**Não estão:** `lobbyId`, `lobbyCode`, `myRole`, `isPvP` — nem `currentView`.

Então o F5 te devolve ao menu com o tabuleiro guardado mas sem nenhuma noção de
que havia uma sala, e **não existe caminho de volta**. A sala fica aberta, com
você "dentro" dela, para sempre. No celular isso não é acidente raro: o
navegador mata aba em segundo plano o tempo todo, e o cenário testado pelo dono
do projeto foi justamente celular × PC.

### 3.2 O que fazer

#### B1 — Guardar a sessão de sala

Acrescente ao `partialize`: `lobbyId`, `lobbyCode`, `myRole`, `isPvP`.

**Não** acrescente `currentView`. A tela de volta é decidida pela verificação do
B2, não pelo que estava aberto antes — senão um `lobbyId` morto te deixa preso
numa tela de PvP que não existe mais.

#### B2 — Verificar e readotar, no arranque

Um módulo novo, `client/src/hooks/retomadaDePvp.ts`, com a **regra pura** (de
novo o padrão do `pvpSync.ts`) e um `useEffect` no `App` que a consome.

A regra pura responde: dado o que foi guardado e o documento da sala como ele
está agora, **o que fazer**?

```ts
export type Retomada =
  | { acao: 'retomar'; gameState: GameState }
  | { acao: 'descartar'; motivo: MotivoDeDescarte };

export type MotivoDeDescarte =
  | 'semSessaoGuardada'
  | 'salaNaoExiste'
  | 'salaEncerrada'
  | 'naoSouParticipante'
  | 'acordoIrrecuperavel'   // ver B3
  | 'partidaNaoComecou';
```

O fluxo no `App`:
1. Há `lobbyId` guardado e `isPvP`? Se não, nada a fazer.
2. Busca o documento com `getDoc` (**uma** leitura, não um `onSnapshot`).
3. Passa o documento e o `uid` atual pela regra pura.
4. `'retomar'` → `setLobbySession(...)`, adota o `gameState` **remoto** e
   `setCurrentView('PVP')`.
5. `'descartar'` → `clearLobbySession()` e fica no menu. Diga o motivo numa
   linha, com a frase vindo de um `Record<MotivoDeDescarte, …>` exaustivo nos
   dois idiomas, pelo mesmo molde do `CHAVE_DO_MOTIVO` que já existe em
   `client/src/firebase/diagnosticoPvp.ts`. Motivo novo não compila sem o texto.

**O uid é o mesmo depois do F5?** Sim — o login anônimo do Firebase persiste no
`IndexedDB` do navegador. Mas **confira isso rodando**, não confiando: se o
`uid` mudar, `isParticipant()` falha e você cai em `'naoSouParticipante'`, que é
o comportamento correto, só que sem volta possível. Vale medir numa aba anônima
também.

#### B3 — O buraco do acordo de semente (leia isto, é sutil)

O commit-reveal (`shared/src/sementeDaPartida.ts` +
`client/src/firebase/acordoDeSala.ts`) tem três passos: o host publica o SHA-256
da metade dele, o guest publica a dele aberta, o host revela. A metade secreta
do host mora **só na memória**, num `sementeHostRef` dentro de
`client/src/ui/LobbyPage.tsx` (linha ~137).

**Se o host atualiza a página antes de revelar, a sala morre para sempre.** A
metade dele se perdeu, e as regras do Firestore fazem de `sementeHost` uma
escrita única (`escritaUnica` em `firestore.rules:105`) e do compromisso um
valor imutável — não dá para recomeçar o acordo naquela sala, e isso é de
propósito: podendo reescrever, o host troca compromisso e revelação juntos
depois de ver a metade do guest, e a conferência passa porque os dois valores
são dele.

Duas coisas a fazer, nesta ordem:

1. **Guarde a metade do host no `localStorage`**, sob uma chave derivada do
   `lobbyId` (`hexum-semente-<lobbyId>`), assim que o compromisso é publicado, e
   apague quando a partida começa. Isso é seguro: é o seu próprio segredo, na
   sua própria máquina, e vai ser revelado em segundos de qualquer jeito. Com
   isso o host sobrevive ao F5 e consegue revelar.
2. **Quando mesmo assim não der** (`gameState === null`, `sementeHost === null`,
   sou o host e não tenho a metade guardada), a sala é irrecuperável:
   `'acordoIrrecuperavel'`. Feche a sala (`closeLobby`) e diga à pessoa que a
   partida precisa ser recriada. Não deixe a sala zumbi no banco.

#### B4 — A adoção do estado remoto fura o guarda, UMA vez

Na retomada, o remoto é a verdade: o adversário pode ter jogado enquanto você
estava fora. Mas `shouldAcceptRemoteState` recusaria, porque o estado local
guardado pode estar no mesmo `turnNumber` e ser a sua vez.

Então a adoção da retomada é **explícita e única**: aplique o `gameState` remoto
direto, fora do guarda, no passo 4 do B2 — e **só ali**. Depois disso o
`onSnapshot` normal assume, com o guarda inteiro de novo. Deixe isso escrito em
comentário no código, com o porquê: é a diferença entre "uma adoção inicial
deliberada" e "o guarda foi afrouxado".

### 3.3 Testes

- `retomadaDePvp.test.ts`: um caso por `MotivoDeDescarte`, mais o caso feliz.
- Um caso para cada ponta do B3: host com a metade guardada (retoma) e host sem
  ela (`'acordoIrrecuperavel'`).
- No `npm run pvp`: dê `page.reload()` no guest no meio da partida e confira que
  ele volta ao tabuleiro, com o mesmo estado dos dois lados. Esse é o teste que
  realmente prova a tarefa.

### 3.4 Armadilhas desta tarefa

- **O `persist` guarda o que você listar e mais nada.** Testar isso com a aba
  aberta engana: feche e reabra o navegador.
- **Estado de vista não entra no `persist`.** `dyingUnits`, `ultimoDetalhe`,
  `cursorHex`, `clockSince` ficam de fora, e continuam fora.
- **Não guarde o `gameState` da sala no `persist` esperando que ele seja a
  verdade.** A verdade é o documento; o local é só o que sobrou.

---

## 4. Tarefa C — Tela branca sem explicação

### 4.1 O defeito

Não existe `ErrorBoundary` em lugar nenhum do `client/src` (procure por
`componentDidCatch` e `getDerivedStateFromError`: zero ocorrências). Num cliente
que carrega o motor de jogo inteiro, qualquer exceção de React apaga a tela e
não diz nada — nem "atualize", nem "/status".

### 4.2 O que fazer

Um componente novo, `client/src/ui/RedeDeSeguranca.tsx`. Tem que ser **classe**:
`getDerivedStateFromError` não tem equivalente em hook.

Envolva o conteúdo em `client/src/main.tsx`, por **dentro** do `MotionConfig`
(assim a tela de erro respeita `prefers-reduced-motion`) e por **fora** do
`App`/`StatusPage`:

```tsx
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <RedeDeSeguranca>
        {ehRotaDeStatus(window.location.pathname) ? <StatusPage /> : <App />}
      </RedeDeSeguranca>
    </MotionConfig>
  </StrictMode>,
)
```

A tela de erro precisa de **três saídas**, e a terceira é a que importa:

1. **Recarregar** — `window.location.reload()`.
2. **Abrir `/status`** — a página de diagnóstico que já existe
   (`client/src/ui/StatusPage.tsx`). É o que troca "manda um print" por "abre
   /status e me diz o que aparece".
3. **Recomeçar do zero**, que **apaga o estado guardado**:
   ```ts
   localStorage.removeItem('hexum-game-state-v2');
   ```
   Esta é a saída que justifica a tarefa inteira. O `persist` guarda
   `boardUnits` e `players`; um estado guardado corrompido (por uma migração, um
   campo novo, um `JSON` truncado) faz o `App` quebrar **no arranque**, e aí
   recarregar não resolve nunca — a pessoa fica num laço de tela branca sem
   nenhuma forma de sair. O nome da chave é literal em `gameStore.ts:833`;
   **exporte-o de lá** em vez de repetir a string, senão a regra passa a existir
   em dois lugares que saem de sincronia (§3.2 do `CLAUDE.md`).

### 4.3 Como não quebrar as regras de aparência

- **Nenhuma cor literal.** `varTema('moldura')`, `varTema('molduraTexto')`,
  `LATAO.base`. Há varredura (`client/src/ui/superficie.test.ts`) e ela vai
  reprovar um `#fff`.
- Desenhe sobre `ui/Painel.tsx`, `ui/Botao.tsx` e `ui/Tipografia.tsx` (`Titulo`,
  `Rotulo`) — a `Cinzel` só aparece por ali.
- **Um latão só por tela**: o botão principal é "Recarregar"; os outros dois são
  `neutro` e `fantasma`.
- Quem rola precisa de `min-h-full` no filho (§4: "quem rola não centra").

**Um cuidado específico:** a tela de erro pode ser renderizada quando o próprio
tema falhou. Não a faça depender de nada que o `App` monta — nada de store, nada
de `useAuth`, nada de Firebase. Ela lê `varTema` e pronto, e o `body` já tem
fundo explícito.

### 4.4 Outra metade: o erro tem que chegar ao console

`componentDidCatch` deve dar `console.error` com o erro **e** o
`componentStack`. `catch {}` sem `err` é defeito neste projeto (§4). Hoje não há
telemetria nenhuma (ver §7.3); o console é tudo o que existe.

### 4.5 Testes

`client/src/ui/RedeDeSeguranca.test.tsx`:
- um filho que lança → a tela de erro aparece, e o `console.error` foi chamado
  (espione com `vi.spyOn`);
- um filho que não lança → passa reto;
- o botão de recomeçar remove a chave do `localStorage` (espione
  `Storage.prototype.removeItem`).

Em `StrictMode` o React renderiza duas vezes em desenvolvimento, e o erro
aparece duas vezes no console. Isso é esperado — não "conserte".

---

## 5. Tarefa D — O `index.html` tem sete linhas

### 5.1 O defeito

`client/index.html` hoje:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Hexum</title>
  </head>
  ...
```

E `client/public/` tem **um arquivo só**: `favicon.svg`.

Falta: `meta description`, Open Graph, `apple-touch-icon`, `manifest`,
`theme-color`, `robots.txt`. E o `lang="en"` está cravado num jogo bilíngue.

O que mais dói na prática: **link do jogo colado no WhatsApp, no Discord ou no
Twitter não mostra nada** — nem título, nem descrição, nem imagem. Para um jogo
que se divulga mandando o link para amigos, isso é a primeira impressão inteira.

### 5.2 O que fazer

#### D1 — As metatags

```html
<meta name="description" content="…" />
<meta property="og:type" content="website" />
<meta property="og:title" content="Hexum" />
<meta property="og:description" content="…" />
<meta property="og:image" content="/og.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="theme-color" content="…" />
```

O `og:url` precisa ser absoluto, então ou você o omite (os sites usam a URL de
onde vieram) ou o injeta no build a partir de uma variável. **Omitir é a escolha
certa aqui**, porque o jogo roda em preview da Vercel e em produção.

O `theme-color` é cor — então ele **não** pode ser um literal escolhido à mão:
ele tem que sair do mesmo token do fundo da página. Como `index.html` não importa
TypeScript, o caminho honesto é gerá-lo. Veja o D3.

#### D2 — As imagens, do mesmo vetor

**A marca sai de um vetor só** (`client/src/art/marcaCaminhos.ts`): é regra da
§4, e `npm run marca` existe justamente para isso — ele já regrava o
`favicon.svg` e já tem um modo `--loja` que rasteriza PNGs (1024, 512, 192, 180,
32, 16) a partir do **mesmo** vetor, pelo **mesmo** pipeline do app.

Então **não desenhe nada à mão**. Estenda `client/scripts/marca.mjs`:
- um alvo novo que escreve `client/public/og.png` (1200×630, o lockup centrado
  sobre o fundo da marca);
- `client/public/apple-touch-icon.png` (180×180) — o tamanho 180 **já é gerado**
  pelo `--loja`, só está indo para `client/arte/loja/`, que fica fora do git.

Atenção: os ícones de loja **não são versionados de propósito** (a fase 7.8
existe para tirar raster do repositório). Já o `og.png` e o `apple-touch-icon`
**precisam** estar em `client/public/` e no git, porque o site os serve. Essa é
a diferença — deixe-a escrita em comentário no script, senão alguém "conserta"
isso depois.

Há teste (`client/src/art/marca.test.ts`) que falha se o SVG versionado
divergir da geometria. **Estenda-o** para os arquivos novos, ou o favicon fica
protegido e o `og.png` não.

#### D3 — O manifest e o `theme-color`

Gere o `client/public/manifest.webmanifest` pelo mesmo script, lendo nome e
cores dos tokens (`client/src/art/tokens.ts`) — é a mesma razão do favicon:
aparência em dois lugares é aparência que diverge.

#### D4 — O `lang`

O `index.html` continua `lang="en"` (é o idioma de origem do dicionário: `en` é
a fonte e `Dicionario` deriva dele — ver o topo de
`client/src/ui/translations.ts`). O ajuste em tempo de execução vai onde o tema
já mexe no `<html>`: `client/src/art/tema.ts`. Uma linha —
`document.documentElement.lang = language` — reagindo ao `language` do store.

#### D5 — `robots.txt`

Um arquivo de três linhas em `client/public/`. Decida uma coisa com o dono do
projeto antes: **`/status` deve ser indexado?** A recomendação é `Disallow:
/status` — a página existe para ser passada a quem está ajudando a depurar, não
para aparecer no Google.

### 5.3 Como verificar

Isto **não** se verifica por teste unitário. Rode `npm run build && npm run
preview` e:
- confira o `<head>` servido;
- valide o cartão com um validador de Open Graph, ou simplesmente mande o link
  da preview da Vercel para si mesmo no WhatsApp e veja se o cartão aparece;
- abra no celular e confirme que o `apple-touch-icon` aparece ao adicionar à tela
  de início.

---

## 6. Verificação comum — passe isto antes de cada commit

```bash
npm run typecheck     # tem que ficar limpo
npm run lint          # tem que ficar em ZERO
npm test              # 322 shared + 413 client, mais os seus
npm run test:rules    # se você tocou em firestore.rules
npm run pvp           # se você tocou em QUALQUER coisa de PvP — e as tarefas A e B tocam
npm run build         # tem que passar
```

E, para as tarefas A, B e C, **olhe no navegador**. O projeto é explícito sobre
isso: teste unitário aqui cobre fiação; "está bom" se vê, e os dois medem coisas
diferentes. O `jsdom` não faz layout, então painel que come clique **não** é
pego por teste nenhum — a rede para isso é `npm run cliques`, e ela precisa
passar se você acrescentou qualquer painel fixo (tarefas A e C acrescentam).

### Git

- Trabalhe numa branch própria. **Não abra pull request sem o dono pedir.**
- Mensagens de commit em português, no estilo do repositório: elas contam **o que
  quebrou**, não o que foi digitado. Olhe `git log` para pegar o tom.
- Atualize a documentação no mesmo commit da mudança:
  - `CLAUDE.md` §2 (a árvore de arquivos) e §4 (armadilha nova, atributo
    `data-*` novo);
  - `Armadilhas.md` com a história — o que quebrou, como apareceu, o que foi
    medido;
  - `Plano_Implementacao.md` com o item fechado.

---

## 7. O que NÃO bloqueia o lançamento (mas está mapeado)

### 7.1 Não existe revanche

Terminou a partida, os dois voltam ao menu e precisam combinar um código novo.
Não há `rematch` em lugar nenhum do código. É atrito, não defeito. O caminho
natural é um botão na `GameOverUI.tsx` que cria a sala nova e passa o código ao
outro pela sala velha, antes de fechá-la.

### 7.2 Lixo que não é recolhido

- Sala abandonada só o host apaga (`firestore.rules:144`).
- `lobbyCodes` tem `allow delete: if false` (linha 62) — **de propósito**: código
  apagado é código que pode ser reusado apontando para outra sala. Mas isso
  significa que o índice cresce para sempre.
- `generateLobbyCode()` (`client/src/firebase/firestore.ts:182`) não verifica
  colisão, e o `batch.set` sobrescreveria um código existente.

Com dez pessoas, nada disso importa. No teto do plano grátis (146 partidas por
dia, medido) começa a morder. A correção sem servidor é um TTL do Firestore na
coleção, que não exige plano Blaze.

### 7.3 Nenhuma telemetria de erro

Hoje você só fica sabendo que quebrou se alguém contar. O `/status` responde
"está de pé?"; não responde "quebrou às 3 da manhã para o fulano". Um Sentry no
plano grátis resolve, e o `ErrorBoundary` da tarefa C é o lugar natural de
pendurá-lo — mas **não** o pendure junto: faça o C primeiro, sem dependência
externa nenhuma.

### 7.4 Fora do código

O plano **Vercel Hobby proíbe uso comercial**. Se nunca vai entrar dinheiro,
tudo bem; se um dia entrar, é o plano que muda, não o código. Confirme os termos
antes de qualquer monetização.

---

## 8. A dívida maior, que fica para depois do lançamento

**O adversário enxerga a sua mão e o seu baralho.** O estado mora num documento
único e o Firestore autoriza por **documento**, não por campo — está escrito em
`firestore.rules:12-21`. Entre amigos ninguém vai abrir o DevTools; com
desconhecido ou em ranqueado, vira o problema principal.

Já está dimensionado, e **não depende do plano Blaze**: semente de baralho **por
jogador**, secreta, comprometida no início e revelada no fim — o mesmo molde do
commit-reveal que já existe em `shared/src/sementeDaPartida.ts`. O trabalho real
é (a) recepção por **fusão** em `useMultiplayer.ts`, que hoje aplica
`setState` por atacado nas linhas 87-101, e (b) um `createInitialState`
assimétrico, que monta o seu baralho de verdade e o do adversário só nas
contagens. Estimativa: **2 a 4 dias**.

O que já está pronto para isso:
- `redactStateFor(state, viewerId)` em `shared/src/gameEngine.ts` devolve a visão
  pública do estado;
- o motor é semeável (`comSemente`, `createInitialState(recipes, semente)`);
- as regras de segurança têm suíte própria no emulador.

O que **só** um servidor autoritativo resolve (dívida 1 do `CLAUDE.md` §7): o
host pode calar no passo 3 do commit-reveal, porque já viu que partida sairia; e
um cliente adulterado mente sobre o relógio como já mente sobre o resto. Entre
dois clientes não há conserto — quem arbitra abandono é um terceiro, e terceiro
é servidor.

---

## 9. Resumo de uma linha por tarefa

| | O que é | Onde começa |
| --- | --- | --- |
| **A** | Sinal de saída no `pagehide` + aviso local por inatividade + botão de encerrar. **Sem heartbeat** (dobra a cota) e **sem relógio automático** (diverge). | `client/src/hooks/useMultiplayer.ts`, `client/src/firebase/firestore.ts` |
| **B** | `lobbyId`/`lobbyCode`/`myRole`/`isPvP` no `persist`, verificação no arranque, adoção única do estado remoto, e a metade da semente do host no `localStorage`. | `client/src/store/gameStore.ts:837`, `client/src/ui/LobbyPage.tsx` |
| **C** | `ErrorBoundary` de classe com três saídas, sendo uma delas apagar o `persist`. | `client/src/main.tsx`, `client/src/ui/` |
| **D** | Metatags, Open Graph, `og.png` e `apple-touch-icon` **gerados do mesmo vetor**, manifest, `robots.txt`, `lang` em tempo de execução. | `client/index.html`, `client/scripts/marca.mjs` |
