import { ANIMACOES_LIGADAS, DURACAO, RITMO, dur } from '../art/motion';
import { create } from 'zustand';
import { persist, subscribeWithSelector } from 'zustand/middleware';
import {
  endTurn, createInitialState, hasAnyValidAction, getBestAction,
  discardCard as discardCardRule, getPendingDiscards, HAND_LIMIT,
  consumeTime, MATCH_TIME_MS as MATCH_TIME_MS_RULE, getHexNeighbors,
} from 'shared';
import type { GameState, HexCoordinates, Unit, DeckRecipe, WinReason } from 'shared';
import { createCombatActions } from './combatActions';
import { createSandboxActions } from './sandboxActions';
import { jaViuTutorial } from './firstRun';
import { carregarDeck, salvarDeck } from './deckStorage';
import type { AnimationActor, AnimationType, EfeitoAtivo, ImpactoVisual } from './animationActions';
import { agendarAtaque, agendarEfeitoDeCarta } from './animationActions';
import { ATRASO_IMPACTO_CONJURACAO, efeitoDeCarta } from '../art/efeitoMap';
import type { SituacaoDoAdversario } from '../hooks/abandonoDoAdversario';
import type { MotivoDeDescarte } from '../hooks/retomadaDePvp';

/**
 * Chave única do `persist` no `localStorage`. Exportada para que a rede de
 * segurança (`RedeDeSeguranca`) apague a MESMA chave sem repetir o literal em
 * dois lugares que sairiam de sincronia (§3.2 do CLAUDE.md).
 */
export const CHAVE_DO_ESTADO_PERSISTIDO = 'hexum-game-state-v2';

/** Orçamento de tempo de cada jogador, em ms. Reexportado do motor: é regra de jogo. */
export const MATCH_TIME_MS = MATCH_TIME_MS_RULE;

/** Limites do laço da IA: evitam travar a aba se uma ação não avançar o estado. */
const AI_MAX_ACTIONS_PER_TURN = 25;
// Inclui o tempo de animação, que agora é esperado entre as ações.
const AI_MAX_TURN_MS = 60_000;

/** Tempo de parede alvo por ação da IA, para o ritmo da partida não mudar. */
const AI_PACE_MS = 800;
/**
 * Quanto esperar pelo efeito de uma ação antes de concluir que o motor a
 * recusou. Precisa cobrir a janela de animação (`RESOLVE_WINDOW_MS`), senão
 * toda ação animada é lida como "sem efeito".
 */
const AI_EFFECT_TIMEOUT_MS = 2500;

export type Difficulty = 'facil' | 'normal' | 'dificil';

/**
 * Orçamentos calibrados pelo custo MEDIDO da busca num meio-jogo real
 * (profundidade 2: 9ms, 3: 92ms, 4: 644ms, 5: 5.4s por jogada). O orçamento
 * precisa folgar sobre o custo, senão o aprofundamento iterativo aborta a
 * profundidade no meio e descarta o resultado, caindo para a anterior.
 *
 * Medido em confronto direto: profundidade 4 vence profundidade 2 em 63,3%
 * (IC95 51,1-75,5). Profundidade 5 custaria ~40s por turno — inviável numa
 * partida de 3 minutos.
 */
export const AI_DIFFICULTY: Record<Difficulty, { maxDepth: number; timeBudgetMs: number }> = {
  facil:   { maxDepth: 2, timeBudgetMs: 150 },
  normal:  { maxDepth: 3, timeBudgetMs: 400 },
  dificil: { maxDepth: 4, timeBudgetMs: 1500 },
};

/** Resumo barato do estado: detecta se a ação da IA realmente mudou algo. */
function aiProgressSignature(state: GameState): string {
  const units = Object.values(state.boardUnits)
    .map(u => `${u.id}:${u.position.q},${u.position.r}:${u.hp}:${u.canMove ? 1 : 0}${u.canAttack ? 1 : 0}`)
    .sort()
    .join(';');
  const players = Object.values(state.players)
    .map(p => `${p.id}:${p.mana}:${p.maxMana}:${p.hand.length}:${p.canOfferCard ? 1 : 0}`)
    .sort()
    .join(';');
  return `${state.currentTurnPlayerId}|${state.currentPhase}|${units}|${players}`;
}

/**
 * Espera a animação em curso assentar.
 *
 * Isto é RITMO, não correção. Desde a separação simulação/apresentação o
 * resultado da ação já está no estado antes de a animação começar, então a IA
 * poderia encadear tudo em milissegundos sem perder nada — só ficaria
 * ilegível, com oito animações se atropelando. Antes era correção: os
 * wrappers só aplicavam o resultado dentro do `setTimeout`, e a próxima ação
 * cancelava a anterior, que era como todo ataque da IA sumia do tabuleiro.
 */
async function settleAnimations(get: () => { isResolving: boolean }): Promise<void> {
  const limite = Date.now() + AI_EFFECT_TIMEOUT_MS;
  while (get().isResolving && Date.now() < limite) {
    await new Promise(resolve => setTimeout(resolve, RITMO.esperaDeAnimacao));
  }
}


/** Id de linha de log por contador: `Math.random` dava colisão de `key`. */
let logSeq = 0;
const nextLogId = () => `log${++logSeq}`;

interface GameLog {
  id: string;
  message: string;
  playerId: string;
  /** Quantas vezes seguidas a MESMA linha chegou. 1 na primeira. */
  vezes: number;
}

export interface GameStore extends GameState {
  currentView: 'MENU' | 'PLAY' | 'SANDBOX' | 'PVP' | 'DECK';
  setCurrentView: (view: 'MENU' | 'PLAY' | 'SANDBOX' | 'PVP' | 'DECK') => void;
  // PvP
  lobbyId: string | null;
  lobbyCode: string | null;
  p1Name: string;
  p2Name: string;
  myRole: 'p1' | 'p2' | null;
  isPvP: boolean;
  isMatchStarted: boolean;
  /** Estado de VISTA: aviso quando o adversário some no PvP. Fora do `persist`. */
  situacaoAdversario: SituacaoDoAdversario;
  /** Timestamp local de quando o jogador clicou em "Esperar" no aviso de abandono. */
  esperaDeAbandonoEm: number;
  setSituacaoAdversario: (situacao: SituacaoDoAdversario) => void;
  esperarAdversario: () => void;
  /** Encerra a partida PvP dando vitória local por abandono (ação explícita do jogador). */
  encerrarPorAbandono: () => void;
  /** Estado de VISTA: motivo exibido no menu quando uma sessão PvP salva não pôde ser retomada. */
  avisoRetomadaPvp: MotivoDeDescarte | null;
  setAvisoRetomadaPvp: (motivo: MotivoDeDescarte | null) => void;
  /** Estado de VISTA: sinaliza ao LobbyPage para retomar a sala de espera/revelação sem limpá-la. */
  retomandoAcordo: boolean;
  /**
   * Adoção ÚNICA e deliberada do `gameState` remoto na retomada pós-F5 (Plano B4).
   * Fura `shouldAcceptRemoteState` apenas aqui no arranque; depois o `onSnapshot`
   * normal assume com o guarda inteiro.
   */
  retomarEstadoPvpRemoto: (estadoRemoto: GameState) => void;
  setLobbySession: (lobbyId: string, lobbyCode: string, myRole: 'p1' | 'p2') => void;
  setPlayerNames: (p1: string, p2: string) => void;
  setMatchStarted: (started: boolean) => void;
  /**
   * Monta a partida PvP a partir da semente ACORDADA pelos dois lados.
   *
   * Os dois clientes chamam isto com o mesmo número e chegam ao mesmo estado,
   * sem ninguém transmitir nada: `createInitialState` é determinística dada a
   * semente. Antes, quem montava era o host — e quem monta, escolhe.
   */
  iniciarPartidaPvp: (semente: number) => void;
  clearLobbySession: () => void;
  selectedHex: HexCoordinates | null;
  /**
   * Casa sob o cursor de TECLADO. Estado de vista, como `dyingUnits`: o motor
   * não sabe que existe, e ele não entra no `partialize` do `persist`.
   */
  cursorHex: HexCoordinates | null;
  selectedCard: string | null;
  /**
   * A ÚLTIMA COISA QUE O JOGADOR ESCOLHEU, para o painel de detalhe do
   * desktop não piscar.
   *
   * O painel mostrava só `selectedHex`/`selectedCard`, e toda ação do jogo
   * limpa os dois — atacar, mover, curar, jogar carta. O resultado, medido no
   * navegador: escolher a peça acende a carta, atacar APAGA, e a tela volta
   * ao vazio no instante em que a pessoa mais quer ver o que mudou. Pior, o
   * sumiço parece que o clique não pegou, então ela clica de novo — e aí, com
   * a peça já desmarcada, o clique vira SELEÇÃO do inimigo e a carta dele
   * aparece. Os dois incômodos (a carta piscando e a carta do inimigo
   * aparecendo sem motivo) são o mesmo defeito.
   *
   * Guarda uma REFERÊNCIA, nunca uma cópia: o painel relê `boardUnits` a cada
   * render, então vida e estados são sempre os de agora e a peça que morreu
   * cai fora sozinha. Estado de VISTA, como `cursorHex` e `dyingUnits` — não
   * entra no `GameState`, não entra em `cloneGameState()` e não entra no
   * `partialize` do `persist`.
   *
   * SÓ o desktop lê. No celular o painel continua nascendo e sumindo com a
   * escolha, porque lá o espaço é o problema e não a sobra (§4).
   */
  ultimoDetalhe: { tipo: 'carta'; id: string } | { tipo: 'unidade'; id: string } | null;
  targetHex: HexCoordinates | null;
  selectedAbility: string | null;
  inspectedItem: { type: 'card' | 'unit'; id: string } | null;
  logs: GameLog[];
  animatingUnits: Record<string, AnimationType>;
  sandboxMode: boolean;
  isVsAI: boolean;
  isAiThinking: boolean;
  isInspectMode: boolean;
  toggleInspectMode: () => void;
  /** Painel com a lista de atalhos. Vista pura, fora do `persist`. */
  showShortcutHelp: boolean;
  toggleShortcutHelp: () => void;
  /** Painel "Como Jogar". Vista pura, fora do `persist` (ver `firstRun.ts`). */
  showHowToPlay: boolean;
  openHowToPlay: () => void;
  closeHowToPlay: () => void;
  /** O baralho que o jogador montou. É ele que entra na próxima partida. */
  deck: DeckRecipe;
  setDeck: (recipe: DeckRecipe) => void;
  isHandExpanded: boolean;
  toggleHandExpanded: () => void;
  setSelectedHex: (hex: HexCoordinates | null) => void;
  setCursorHex: (hex: HexCoordinates | null) => void;
  setSelectedCard: (cardId: string | null) => void;
  setTargetHex: (hex: HexCoordinates | null) => void;
  setSelectedAbility: (ability: string | null) => void;
  setInspectedItem: (item: { type: 'card' | 'unit'; id: string } | null) => void;
  offerCard: (cardId: string) => void;
  healUnit: (healerId: string, targetId: string) => void;
  attemptMove: (unitId: string, hex: HexCoordinates, useSpecial?: boolean) => void;
  attemptAttack: (attackerId: string, targetId: string, useSpecial?: boolean) => void;
  attemptHeal: (healerId: string, targetId: string) => void;
  attemptPlayCard: (cardId: string, hex: HexCoordinates) => void;
  triggerEndTurn: () => void;
  /** Descarta uma carta durante a END_PHASE (limite de mão). */
  discardCard: (cardId: string) => void;
  runAiTurn: () => Promise<void>;
  addLog: (message: string, playerId: string) => void;
  clearLogs: () => void;
  surrender: () => void;
  setSandboxMode: (enabled: boolean) => void;
  spawnUnit: (unitName: string, hex: HexCoordinates, playerId: string) => void;
  addCardToHand: (cardId: string) => void;
  sandboxPlayCard: (cardId: string, hex: HexCoordinates, playerId: string) => void;
  /**
   * O EFEITO EM CURSO — um, e não quinze (ver `animationActions.ts`). É
   * estado de VISTA, como `dyingUnits`: não entra no `GameState` e nada de
   * regra pode lê-lo.
   */
  efeitoAtivo: EfeitoAtivo | null;
  isLogVisible: boolean;
  toggleLog: () => void;
  resetGame: () => void;
  purifyArena: () => void;
  removeUnit: (unitId: string) => void;
  isAutoPlay: boolean;
  difficulty: Difficulty;
  setDifficulty: (d: Difficulty) => void;
  toggleAutoPlay: () => void;
  /** Contador de ações: invalida callbacks de animação de uma ação já superada. */
  actionSeq: number;
  /** true enquanto uma animação está tocando. É flag de VISTA: desde a
   *  separação simulação/apresentação o estado de jogo já está aplicado,
   *  então isto só pausa o relógio e segura cliques por conforto visual. */
  isResolving: boolean;
  /**
   * Corpos que o motor já removeu do tabuleiro mas que o desenho ainda mostra
   * até a animação de morte acabar. É estado de VISTA: não entra em
   * `GameState`, não é persistido e nada de regra pode lê-lo.
   */
  dyingUnits: Record<string, Unit>;
  /** Estado de VISTA de impacto (recuo direcional, dano flutuante `-N` e HP visual). */
  impactosVisuais: Record<string, ImpactoVisual>;
  isHandVisible: boolean;
  toggleHand: () => void;
  /**
   * No CELULAR, se o detalhe da carta está ABERTO na carta inteira ou
   * recolhido na barra do rodapé. Fechado é o padrão, e é o que tira o painel
   * de cima das casas realçadas — ver a §4 do `CLAUDE.md`. No desktop não
   * muda nada: lá o detalhe mora na coluna da esquerda, que é vazia.
   */
  isCardDetailsExpanded: boolean;
  toggleCardDetails: () => void;
  /**
   * Instante (Date.now) em que o relógio do jogador da vez passou a correr.
   * `null` = parado; o próximo tick reancora. Medir por delta de relógio real,
   * e não contando ticks, mantém a contagem honesta quando a aba é throttled
   * ou quando a busca da IA bloqueia a thread por centenas de ms.
   */
  clockSince: number | null;
  isTimerRunning: boolean;
  startTimer: () => void;
  stopTimer: () => void;
  tickClock: () => void;
  triggerRemoteVfx: (vfx: NonNullable<GameState['lastActionVfx']>) => void;
  language: 'en' | 'pt';
  setLanguage: (lang: 'en' | 'pt') => void;
}

/**
 * O LADO do jogador, por extenso.
 *
 * O tabuleiro pinta o p1 de azul e o p2 de vermelho desde a 7.0 (§4, "cor de
 * jogador fala de jogador"), então o log fala a mesma língua da tela. Existe
 * como função para que a troca do par de esmalte, se um dia acontecer, tenha
 * um lugar só para ser feita — foi exatamente o verde/roxo vivo no texto do
 * log que a §4 mandou aposentar.
 */
export function ladoDoJogador(playerId: string, lang: 'en' | 'pt'): string {
  if (playerId === 'p1') return lang === 'pt' ? 'Azul' : 'Blue';
  return lang === 'pt' ? 'Vermelho' : 'Red';
}

export const useGameStore = create<GameStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
      ...createInitialState(),
      language: (typeof navigator !== 'undefined' && navigator.language.startsWith('pt')) ? 'pt' : 'en',
      setLanguage: (lang: 'en' | 'pt') => set({ language: lang }),
      currentView: 'MENU',
      // PvP state
      lobbyId: null,
      lobbyCode: null,
      p1Name: 'Jogador 1',
      p2Name: 'Jogador 2',
      myRole: null,
      isPvP: false,
      isMatchStarted: false,
      situacaoAdversario: 'presente',
      esperaDeAbandonoEm: 0,
      setSituacaoAdversario: (situacaoAdversario) => set({ situacaoAdversario }),
      esperarAdversario: () => set({
        situacaoAdversario: 'presente',
        esperaDeAbandonoEm: Date.now(),
      }),
      encerrarPorAbandono: () => {
        const state = get();
        if (!state.isPvP || state.currentPhase === 'GAME_OVER' || !state.myRole) return;
        set({
          currentPhase: 'GAME_OVER',
          winner: state.myRole,
          winReason: 'abandon',
          isTimerRunning: false,
          situacaoAdversario: 'presente',
          actionSeq: state.actionSeq + 1,
          isResolving: false,
        });
      },
      avisoRetomadaPvp: null,
      setAvisoRetomadaPvp: (avisoRetomadaPvp) => set({ avisoRetomadaPvp }),
      retomandoAcordo: false,
      retomarEstadoPvpRemoto: (estadoRemoto) => set(state => ({
        matchId: estadoRemoto.matchId,
        turnNumber: estadoRemoto.turnNumber,
        currentPhase: estadoRemoto.currentPhase,
        currentTurnPlayerId: estadoRemoto.currentTurnPlayerId,
        players: estadoRemoto.players,
        boardUnits: estadoRemoto.boardUnits,
        combatLogs: estadoRemoto.combatLogs ?? [],
        winner: estadoRemoto.winner,
        winReason: estadoRemoto.winReason,
        lastActionVfx: estadoRemoto.lastActionVfx,
        language: state.language,
        isPvP: true,
        isMatchStarted: true,
        retomandoAcordo: false,
        avisoRetomadaPvp: null,
        currentView: 'PVP',
        sandboxMode: false,
        isVsAI: false,
        isAutoPlay: false,
        clockSince: null,
        isTimerRunning: true,
        situacaoAdversario: 'presente',
        esperaDeAbandonoEm: 0,
        selectedHex: null,
        selectedCard: null,
        targetHex: null,
        ultimoDetalhe: null,
      })),
      setLobbySession: (lobbyId, lobbyCode, myRole) => set({
        lobbyId, lobbyCode, myRole, isPvP: true, isMatchStarted: false,
        situacaoAdversario: 'presente', esperaDeAbandonoEm: 0,
      }),
      setPlayerNames: (p1, p2) => set({ p1Name: p1, p2Name: p2 }),
      setMatchStarted: (started) => set({ isMatchStarted: started }),
      iniciarPartidaPvp: (semente) => set(state => ({
        ...createInitialState(undefined, semente),
        language: state.language,
        isMatchStarted: true,
        sandboxMode: false,
        isVsAI: false,
        isAutoPlay: false,
        situacaoAdversario: 'presente',
        esperaDeAbandonoEm: 0,
        selectedHex: null,
        selectedCard: null,
        targetHex: null,
        ultimoDetalhe: null,
        logs: [],
      })),
      clearLobbySession: () => {
        const initialState = createInitialState();
        set(state => ({ 
          ...initialState,
          language: state.language,
          lobbyId: null, 
          lobbyCode: null,
          p1Name: 'Jogador 1',
          p2Name: 'Jogador 2',
          myRole: null, 
          isPvP: false,
          isMatchStarted: false,
          retomandoAcordo: false,
          situacaoAdversario: 'presente',
          esperaDeAbandonoEm: 0,
          logs: [],
          selectedHex: null,
          selectedCard: null,
          ultimoDetalhe: null
        }));
      },
      setCurrentView: (view) => {
        if (view === 'SANDBOX') {
          const initialState = createInitialState();
          set(state => ({
            ...initialState,
            language: state.language,
            sandboxMode: true,
            isVsAI: false,
            isAutoPlay: false,
            boardUnits: {},
            players: {
              ...initialState.players,
              p1: { ...initialState.players.p1, hand: [], mana: 99, maxMana: 99 },
              p2: { ...initialState.players.p2, hand: [], mana: 1, maxMana: 1 }
            },
            currentView: view,
            selectedHex: null,
            selectedCard: null,
            ultimoDetalhe: null,
            logs: []
          }));
        } else if (view === 'PLAY') {
          // O jogador leva o baralho que montou; a IA fica com o padrão. É de
          // propósito: a dificuldade é o seletor do menu, e um adversário de
          // baralho fixo é régua estável para medir se o SEU deck melhorou.
          const initialState = createInitialState({ p1: get().deck });
          set(state => ({
            ...initialState,
            language: state.language,
            currentView: 'PLAY',
            sandboxMode: false,
            isVsAI: true,
            isAutoPlay: false,
            selectedHex: null,
            selectedCard: null,
            ultimoDetalhe: null,
            clockSince: null,
            isTimerRunning: true
          }));
        } else if (view === 'PVP') {
          // Modo PvP: não reseta o estado — o lobby já inicializou via createInitialState
          set({
            currentView: 'PVP', sandboxMode: false, isVsAI: false, isAutoPlay: false,
            clockSince: null, isTimerRunning: true
          });
        } else {
          set({ 
            currentView: view, 
            isAutoPlay: false,
            sandboxMode: false,
            isPvP: false,
            selectedHex: null,
            selectedCard: null,
            ultimoDetalhe: null
          });
        }
      },
      selectedHex: null,
      selectedCard: null,
      ultimoDetalhe: null,
      targetHex: null,
      selectedAbility: null,
      inspectedItem: null,
      logs: [],
      animatingUnits: {},
      sandboxMode: false,
      isVsAI: false,
      isAiThinking: false,
      efeitoAtivo: null,
      clockSince: null,
      isTimerRunning: false,
      startTimer: () => set({ isTimerRunning: true, clockSince: null }),
      stopTimer: () => set({ isTimerRunning: false, clockSince: null }),
      /**
       * Avança o relógio de xadrez. Só desconta de quem está na vez, e o
       * desconto em si (e a derrota por tempo) é do motor — aqui só se mede
       * quanto tempo real passou.
       */
      tickClock: () => {
        const state = get();
        const parado =
          !state.isTimerRunning ||
          state.currentPhase === 'GAME_OVER' ||
          state.sandboxMode ||
          // Animação rodando: ninguém paga pelo tempo de tela.
          state.isResolving ||
          // Em PvP cada cliente só conta o próprio tempo; o relógio do
          // adversário chega pelos snapshots que ele publica.
          (state.isPvP && state.currentTurnPlayerId !== state.myRole);

        const agora = Date.now();
        if (parado) {
          if (state.clockSince !== null) set({ clockSince: null });
          return;
        }
        if (state.clockSince === null) {
          set({ clockSince: agora });
          return;
        }

        const decorrido = agora - state.clockSince;
        if (decorrido <= 0) return;

        const depois = consumeTime(state, state.currentTurnPlayerId, decorrido);
        if (depois === state) {
          set({ clockSince: agora });
          return;
        }
        set({ ...depois, clockSince: agora });

      },
      actionSeq: 0,
      isResolving: false,
      dyingUnits: {},
      impactosVisuais: {},
      isAutoPlay: false,
      // `normal` (profundidade 3) e o padrao: `dificil` so se o jogador escolher.
      // Enquanto nao havia seletor na UI, todo mundo pegava profundidade 4 na
      // primeira partida e era varrido do tabuleiro ate o turno 5.
      difficulty: 'normal',
      setDifficulty: (d: Difficulty) => set({ difficulty: d }),
      toggleAutoPlay: () => {
        const newVal = !get().isAutoPlay;
        set({ isAutoPlay: newVal });
        if (newVal) {
          // Pequeno delay para garantir que a UI processe a ativação
          setTimeout(() => get().runAiTurn(), RITMO.turnoDaIa);
        }
      },

      isLogVisible: false,
      toggleLog: () => set(state => ({ isLogVisible: !state.isLogVisible })),

      isInspectMode: false,
      toggleInspectMode: () => set(state => ({ isInspectMode: !state.isInspectMode })),
      showShortcutHelp: false,
      toggleShortcutHelp: () => set(state => ({ showShortcutHelp: !state.showShortcutHelp })),
      // Abre sozinho na PRIMEIRA visita: quem chega não tem de onde saber o
      // que um Lanceiro faz — não há manual nem tooltip de regra. Lido no
      // estado inicial, e não num efeito, para não disparar render em cascata.
      showHowToPlay: !jaViuTutorial(),
      openHowToPlay: () => set({ showHowToPlay: true }),
      closeHowToPlay: () => set({ showHowToPlay: false }),
      // Fica FORA do `persist` do zustand, em chave própria: o `partialize`
      // guarda a partida em andamento, e o baralho tem que sobreviver a um
      // "voltar ao menu" que limpa a partida.
      deck: carregarDeck(),
      setDeck: (recipe) => { salvarDeck(recipe); set({ deck: recipe }); },

      isHandExpanded: false,
      toggleHandExpanded: () => set(state => ({ isHandExpanded: !state.isHandExpanded })),

      isHandVisible: true,
      toggleHand: () => set(state => ({ isHandVisible: !state.isHandVisible })),

      isCardDetailsExpanded: false,
      toggleCardDetails: () => set(state => ({ isCardDetailsExpanded: !state.isCardDetailsExpanded })),

      setSandboxMode: (enabled) => set({ sandboxMode: enabled }),

      // A memória é a última PEÇA ou CARTA escolhida. Escolher o que não é
      // nenhuma das duas (casa vazia no Sandbox) ou largar a escolha no ✕ /
      // Escape limpa — é a saída do painel, que toda seleção precisa ter (§4).
      // As AÇÕES não passam por aqui: elas limpam `selectedHex` com `set`
      // direto, e é por isso que a memória sobrevive ao ataque.
      setSelectedHex: (hex) => set(state => {
        const peca = hex && Object.entries(state.boardUnits).find(
          ([, u]) => u.position.q === hex.q && u.position.r === hex.r,
        );
        return {
          selectedHex: hex, targetHex: null, selectedAbility: null,
          ultimoDetalhe: peca ? { tipo: 'unidade' as const, id: peca[0] } : null,
        };
      }),
      cursorHex: null,
      setCursorHex: (hex) => set({ cursorHex: hex }),
      setSelectedCard: (cardId) => set({
        selectedCard: cardId, selectedHex: null, targetHex: null, selectedAbility: null,
        ultimoDetalhe: cardId ? { tipo: 'carta', id: cardId } : null,
      }),
      setTargetHex: (hex) => set({ targetHex: hex }),
      setSelectedAbility: (ability) => set({ selectedAbility: ability }),
      setInspectedItem: (item) => set({ inspectedItem: item }),

      // Linha repetida CONTA, não empilha. Tocar quatro vezes numa carta cara
      // enchia o log de "Mana insuficiente." idêntico, e no celular o painel
      // tem 160px: as seis cópias empurravam para fora da tela tudo o que
      // tinha acabado de acontecer no tabuleiro. A recusa continua sendo dita
      // — é a §3.5, o clique não pode ficar sem resposta —, agora com o
      // contador ao lado.
      addLog: (message, playerId) => {
        set(state => {
          const ultima = state.logs[state.logs.length - 1];
          if (ultima && ultima.message === message && ultima.playerId === playerId) {
            return {
              logs: [...state.logs.slice(0, -1), { ...ultima, vezes: ultima.vezes + 1 }],
            };
          }
          const nova = { id: nextLogId(), message, playerId, vezes: 1 };
          return { logs: [...state.logs, nova].slice(-50) };
        });
      },

      clearLogs: () => set({ logs: [] }),

      surrender: () => {
        const state = get();
        if (state.currentPhase === 'GAME_OVER') return;

        // Fora do PvP `myRole` é null; quem desiste é sempre o jogador local (p1).
        const loserId = state.isPvP ? (state.myRole ?? 'p1') : 'p1';
        const winnerId = loserId === 'p1' ? 'p2' : 'p1';
        const loserName = loserId === 'p1' ? 'Azul' : 'Vermelho';

        set({
          currentPhase: 'GAME_OVER',
          winner: winnerId,
          winReason: 'surrender',
          isTimerRunning: false,
          actionSeq: state.actionSeq + 1,
          isResolving: false,
        });

        get().addLog(
          get().language === 'pt' ? `${loserName} se rendeu!` : `${loserName} surrendered!`,
          loserId,
        );
      },

      ...createCombatActions(set, get),
      ...createSandboxActions(set, get),

      lastActionVfx: undefined,

      triggerRemoteVfx: (vfx) => {
        const { type, sourceId, targetId, targetPos, sourcePos, abilityId } = vfx;
        const state = get();
        
        if (type === 'ATTACK' && sourceId && targetId) {
          // A unidade pode já ter sumido do tabuleiro local quando o VFX chega.
          const localAttacker = state.boardUnits[sourceId];
          const localTarget = state.boardUnits[targetId];
          const attackerPos = localAttacker?.position ?? sourcePos;
          const targetPosition = localTarget?.position ?? targetPos;

          if (attackerPos && targetPosition) {
            const attacker: AnimationActor = {
              id: sourceId,
              position: attackerPos,
              playerId: localAttacker?.playerId ?? '',
              unitClass: localAttacker?.unitClass ?? 'Arqueiro',
            };
            const target: AnimationActor = {
              id: targetId,
              position: targetPosition,
              playerId: localTarget?.playerId ?? '',
              unitClass: localTarget?.unitClass,
            };
            const animations: Record<string, AnimationType> = { [sourceId]: 'attacking', [targetId]: 'damaged' };
            // Este caminho só repete o efeito visual da jogada do adversário:
            // o estado vem pelo snapshot, e por isso a mensagem vai vazia (o
            // log do adversário chega junto do estado, não daqui).
            //
            // Aqui estava a SEGUNDA cópia da cadeia de oito `if (unitClass
            // === …)`, idêntica à de `attemptPlayCard`. Hoje as duas chamam o
            // mesmo agendador, que lê o mesmo mapa — trocar o traço de uma
            // classe passou a ser uma linha em `art/efeitoMap.ts`, e não há
            // mais como a jogada local e a repetição do PvP divergirem.
            agendarAtaque(set, get, attacker, target, animations, '');
          }
        } else if (type === 'HEAL' && sourceId && targetId) {
          set({ animatingUnits: { [targetId]: 'healing' } });
          setTimeout(() => set({ animatingUnits: {} }), dur(DURACAO.cura));
        } else if (type === 'SPELL' && abilityId && targetPos) {
          const desenho = efeitoDeCarta(abilityId);
          if (!desenho) return;
          const alvos = abilityId === 'spl_muralha'
            ? [targetPos, ...getHexNeighbors(targetPos)]
            : [targetPos];
          // A transfusão é um ELO: a linha sai do alvo e chega no Rei de quem
          // conjurou, então ela precisa das duas pontas.
          const de = abilityId === 'spl_transfusao' ? targetPos : undefined;
          const chegada = abilityId === 'spl_transfusao' && sourcePos ? [sourcePos] : alvos;
          const fracaoAtraso = desenho.tipo === 'conjuracao'
            ? (ATRASO_IMPACTO_CONJURACAO[desenho.variante] ?? 0)
            : 0;
          const duracaoDaCarta = desenho.tipo === 'conjuracao' && desenho.variante === 'meteoro'
            ? DURACAO.feitico * 1.5
            : DURACAO.feitico;
          const marcadas: Record<string, AnimationType> = targetId && fracaoAtraso > 0
            ? { [targetId]: 'damaged' }
            : {};
          agendarEfeitoDeCarta(set, desenho, chegada, {
            de,
            marcadas,
            atrasoDeImpactoMs: duracaoDaCarta * fracaoAtraso,
            duracaoMs: duracaoDaCarta,
          });
        }
      },

      triggerEndTurn: () => {
        try {
          const currentGameState = get();
          const pId = currentGameState.currentTurnPlayerId;
          const newState = endTurn(currentGameState);
          // Mão acima do limite: o turno fica parado até o jogador descartar.
          const awaitingDiscard = newState.currentPhase === 'END_PHASE';

          set({
            ...newState,
            selectedHex: null,
            selectedCard: null,
            ...(awaitingDiscard ? {} : { clockSince: null, isTimerRunning: true }),
            // Qualquer animação pendente do turno anterior deixa de valer.
            actionSeq: currentGameState.actionSeq + 1,
            isResolving: false,
          });

          if (awaitingDiscard) {
            const pending = getPendingDiscards(newState, pId);
            get().addLog(
              get().language === 'pt'
                ? `Mão acima do limite de ${HAND_LIMIT}: descarte ${pending} carta(s).`
                : `Hand over the ${HAND_LIMIT}-card limit: discard ${pending} card(s).`,
              pId,
            );
            return;
          }

          // O tabuleiro pinta o p2 de VERMELHO desde a 7.0; dizer "Purple"
          // aqui é o par de cor aposentado (verde/roxo) vivo no log — os
          // "dois pares de cor de jogador rodando ao mesmo tempo" da §4.
          //
          // E a FRASE é traduzida. Esta é a linha mais repetida do log — uma
          // por turno —, e estava cravada em inglês: bastava ela para a
          // narração inteira parecer não traduzida, mesmo com todo o resto em
          // português. `addLog` recebe texto pronto, então quem chama é quem
          // tem que escolher o idioma; não há um só lugar que conserte isso.
          get().addLog(
            get().language === 'pt'
              ? `Turno do ${ladoDoJogador(pId, 'pt')} encerrado.`
              : `${ladoDoJogador(pId, 'en')}'s turn ended.`,
            pId,
          );

          const updatedState = get();
          const autoBattleTarget = updatedState.isAutoPlay ? 200 : 1000;
          if (updatedState.currentPhase !== 'GAME_OVER' && (updatedState.isAutoPlay || (updatedState.isVsAI && updatedState.currentTurnPlayerId === 'p2'))) {
            setTimeout(() => get().runAiTurn(), autoBattleTarget);
          } else if (updatedState.currentPhase === 'MAIN_PHASE' && !updatedState.sandboxMode && !hasAnyValidAction(updatedState, updatedState.currentTurnPlayerId)) {
            // Se o PRÓXIMO jogador não tem nenhuma ação, passa sozinho.
            setTimeout(() => {
              try {
                const latest = get();
                if (latest.currentTurnPlayerId === updatedState.currentTurnPlayerId &&
                    latest.currentPhase === 'MAIN_PHASE' &&
                    !hasAnyValidAction(latest, latest.currentTurnPlayerId)) {
                  latest.triggerEndTurn();
                }
              } catch (autoPassErr) {
                console.warn('Auto-pass:', autoPassErr);
              }
            }, RITMO.autoPass);
          }
        } catch (err) {
          console.warn("Erro de Turno:", err instanceof Error ? err.message : err);
        }
      },

      discardCard: (cardId) => {
        try {
          const current = get();
          const pId = current.currentTurnPlayerId;
          const newState = discardCardRule(current, pId, cardId);
          const stillPending = newState.currentPhase === 'END_PHASE';

          set({
            ...newState,
            selectedCard: null,
            selectedHex: null,
            ...(stillPending ? {} : { clockSince: null, isTimerRunning: true }),
          });

          get().addLog(
            get().language === 'pt' ? `Descartou uma carta.` : `Discarded a card.`,
            pId,
          );

          if (stillPending) return;

          // O tabuleiro pinta o p2 de VERMELHO desde a 7.0; dizer "Purple"
          // aqui é o par de cor aposentado (verde/roxo) vivo no log — os
          // "dois pares de cor de jogador rodando ao mesmo tempo" da §4.
          //
          // E a FRASE é traduzida. Esta é a linha mais repetida do log — uma
          // por turno —, e estava cravada em inglês: bastava ela para a
          // narração inteira parecer não traduzida, mesmo com todo o resto em
          // português. `addLog` recebe texto pronto, então quem chama é quem
          // tem que escolher o idioma; não há um só lugar que conserte isso.
          get().addLog(
            get().language === 'pt'
              ? `Turno do ${ladoDoJogador(pId, 'pt')} encerrado.`
              : `${ladoDoJogador(pId, 'en')}'s turn ended.`,
            pId,
          );

          const updated = get();
          if (updated.currentPhase !== 'GAME_OVER' &&
              (updated.isAutoPlay || (updated.isVsAI && updated.currentTurnPlayerId === 'p2'))) {
            setTimeout(() => get().runAiTurn(), updated.isAutoPlay ? RITMO.autoJogo : RITMO.aposDescarte);
          }
        } catch (err) {
          console.warn('Erro ao descartar:', err instanceof Error ? err.message : err);
        }
      },

      runAiTurn: async () => {
        const state = get();
        // No modo Auto-Play, permitimos que a IA jogue para QUALQUER jogador
        if (state.isAiThinking || state.currentPhase === 'GAME_OVER') return;
        if (!state.isAutoPlay && state.currentTurnPlayerId !== 'p2') return;

        set({ isAiThinking: true });

        const currentPlayer = state.currentTurnPlayerId;
        const startedAt = Date.now();
        let actionsTaken = 0;

        try {
          while (true) {
            // Uma ação por vez, para a animação de cada uma ser vista. O
            // tabuleiro já está correto antes da espera (ver `settleAnimations`).
            await settleAnimations(get);

            const before = get();
            if (before.currentPhase === 'GAME_OVER') break;
            if (before.currentTurnPlayerId !== currentPlayer) break;

            // Guard-rails: sem eles, uma ação recusada pelo motor (cujo erro é
            // engolido pelos wrappers) faria este laço rodar para sempre.
            if (actionsTaken >= AI_MAX_ACTIONS_PER_TURN || Date.now() - startedAt > AI_MAX_TURN_MS) {
              console.warn('IA: limite de ações/tempo atingido, encerrando o turno.');
              before.triggerEndTurn();
              break;
            }

            const pensouEm = Date.now();
            const action = getBestAction(before, currentPlayer, AI_DIFFICULTY[before.difficulty] ?? AI_DIFFICULTY.normal);
            if (!action) {
              before.triggerEndTurn();
              break;
            }
            if (action.type === 'END_TURN') {
              before.triggerEndTurn();
              // Se parou no limite de mão, o turno ainda é nosso: seguir para
              // descartar em vez de sair e deixar a partida travada.
              if (get().currentPhase === 'END_PHASE' && get().currentTurnPlayerId === currentPlayer) {
                actionsTaken++;
                continue;
              }
              break;
            }

            // Pausa adaptativa: o alvo é AI_PACE_MS de parede por ação. O tempo
            // que a busca gastou pensando ABATE a pausa, em vez de somar a ela.
            // Antes eram 800ms de busca MAIS 800ms de sono decorativo — 6s por
            // turno dormindo. Agora a IA pensa mais fundo sem a partida ficar
            // mais lenta.
            const gasto = Date.now() - pensouEm;
            const pausa = get().isAutoPlay ? 150 : Math.max(120, AI_PACE_MS - gasto);
            await new Promise(resolve => setTimeout(resolve, pausa));
            if (get().currentTurnPlayerId !== currentPlayer) break;

            const signatureBefore = aiProgressSignature(get());
            const actions = get();
            switch (action.type) {
              case 'MOVE':      actions.attemptMove(action.unitId, action.target); break;
              case 'ATTACK':    actions.attemptAttack(action.attackerId, action.targetId, action.special); break;
              case 'PLAY_CARD': actions.attemptPlayCard(action.cardId, action.target); break;
              case 'OFFER':     actions.offerCard(action.cardId); break;
              case 'HEAL':      actions.attemptHeal(action.healerId, action.targetId); break;
              case 'DISCARD':   actions.discardCard(action.cardId); break;
            }
            actionsTaken++;

            // Julgar na hora agora é CORRETO: o efeito da ação já está no
            // estado. Com a aplicação diferida, este teste lia TODO ataque
            // como "sem efeito", a IA encerrava o turno e o `actionSeq++`
            // ainda cancelava a animação — o ataque nunca acontecia.
            if (aiProgressSignature(get()) === signatureBefore) {
              console.warn('IA: ação sem efeito, encerrando o turno.', action.type);
              get().triggerEndTurn();
              break;
            }
          }
        } catch (err) {
          console.error('AI Error:', err);
          if (get().currentTurnPlayerId === currentPlayer) get().triggerEndTurn();
        } finally {
          set({ isAiThinking: false });
        }
      },

      resetGame: () => {
        const initialState = createInitialState();
        set(state => ({
          ...initialState,
          language: state.language,
          selectedHex: null,
          selectedCard: null,
          targetHex: null,
          logs: [],
          animatingUnits: {},
          isAutoPlay: false,
          isAiThinking: false
        }));
      }
    }),
    {
      name: CHAVE_DO_ESTADO_PERSISTIDO,
      // Persistimos a partida e os metadados mínimos da sessão PvP (`lobbyId`,
      // `lobbyCode`, `myRole`, `isPvP`) para sobreviver a F5 / aba morta no
      // celular (Plano B1). `currentView` e `isMatchStarted` continuam FORA de
      // propósito: a tela de volta é decidida pela verificação contra o
      // documento real no arranque (`retomadaDePvp.ts`), nunca pelo que estava
      // aberto antes.
      partialize: (state) => ({
        matchId: state.matchId,
        turnNumber: state.turnNumber,
        currentPhase: state.currentPhase,
        currentTurnPlayerId: state.currentTurnPlayerId,
        winner: state.winner,
        winReason: state.winReason,
        players: state.players,
        boardUnits: state.boardUnits,
        language: state.language,
        isVsAI: state.isVsAI,
        difficulty: state.difficulty,
        sandboxMode: state.sandboxMode,
        lobbyId: state.lobbyId,
        lobbyCode: state.lobbyCode,
        myRole: state.myRole,
        isPvP: state.isPvP,
      }),
    }
  )
)
);

/**
 * O FIM DA PARTIDA DIZ POR QUE ACABOU, e diz UMA vez.
 *
 * A partida terminava em silêncio: `winner` e `winReason` entravam no estado,
 * a tela de fim aparecia, e o log — que é a narração do que aconteceu — não
 * registrava nada. Quem fechasse a tela de fim para reler o tabuleiro ficava
 * com um log que para no meio de um ataque qualquer.
 *
 * O anúncio mora AQUI, numa inscrição única na transição de fase, e não nos
 * quatro lugares que terminam partida (morte do rei no ataque, morte do rei
 * por feitiço, relógio zerado, rendição). Esses quatro já existiam e estavam
 * espalhados entre o motor e dois arquivos de store; escrever a linha em cada
 * um é a forma exata do bug que a §3.2 descreve — a regra em dois lugares que
 * saem de sincronia. `subscribeWithSelector` existe no store justamente para
 * isto, e a transição só acontece uma vez por partida, porque a fase só entra
 * em GAME_OVER vindo de outra coisa.
 */
const MOTIVO_DO_FIM: Record<WinReason, { en: string; pt: string }> = {
  king: {
    en: 'The King has fallen.',
    pt: 'O Rei caiu.',
  },
  timeout: {
    en: 'Out of time.',
    pt: 'Tempo esgotado.',
  },
  deckout: {
    en: 'Deck ran out: no card left to draw.',
    pt: 'Baralho vazio: não havia mais carta para comprar.',
  },
  surrender: {
    en: 'Surrendered.',
    pt: 'Rendição.',
  },
  abandon: {
    en: 'The opponent left the match.',
    pt: 'O adversário abandonou a partida.',
  },
};

useGameStore.subscribe(
  (estado) => estado.currentPhase,
  (fase, antes) => {
    if (fase !== 'GAME_OVER' || antes === 'GAME_OVER') return;
    const estado = useGameStore.getState();
    if (estado.sandboxMode) return;
    const lang = estado.language === 'pt' ? 'pt' : 'en';
    const motivo = estado.winReason ? MOTIVO_DO_FIM[estado.winReason][lang] : '';
    const vencedor = estado.winner ? ladoDoJogador(estado.winner, lang) : null;
    const anuncio = vencedor
      ? (lang === 'pt'
          ? `🏁 Fim de partida — ${motivo} ${vencedor} venceu.`
          : `🏁 Game over — ${motivo} ${vencedor} wins.`)
      : (lang === 'pt' ? `🏁 Fim de partida — ${motivo}` : `🏁 Game over — ${motivo}`);
    // Sem dono: o fim da partida não é jogada de ninguém, e `BattleLog` pinta
    // entrada sem dono na pedra da moldura em vez de inventar um esmalte.
    //
    // E DEPOIS do golpe. A fase vira GAME_OVER no instante do clique, porque o
    // estado já é final quando o wrapper volta (§4) — mas o log do ataque é
    // escrito junto do baque, lá dentro do agendador. Anunciar aqui e agora
    // punha o fim da partida ACIMA do golpe que matou o rei. Com a animação
    // desligada não há agendador nenhum e o log do ataque já foi escrito, então
    // a espera não tem o que esperar.
    const escrever = () => useGameStore.getState().addLog(anuncio, 'fim');
    if (ANIMACOES_LIGADAS) setTimeout(escrever, dur(RITMO.anuncioDeFim));
    else escrever();
  },
);
