/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useGameStore } from './gameStore';
import { createInitialState, MATCH_TIME_MS, getHexDistance } from 'shared';

beforeEach(() => {
  useGameStore.setState({
    ...createInitialState(),
    isPvP: false,
    myRole: null,
    currentPhase: 'MAIN_PHASE',
    winner: undefined,
    isTimerRunning: true,
    clockSince: null,
    sandboxMode: false,
    actionSeq: 0,
    isResolving: false,
  });
});

describe('surrender', () => {
  it('no modo solo entrega a vitória ao oponente, não a quem desiste', () => {
    useGameStore.getState().surrender();
    expect(useGameStore.getState().winner).toBe('p2');
    expect(useGameStore.getState().currentPhase).toBe('GAME_OVER');
  });

  it('no PvP usa o papel local', () => {
    useGameStore.setState({ isPvP: true, myRole: 'p2' });
    useGameStore.getState().surrender();
    expect(useGameStore.getState().winner).toBe('p1');
  });

  it('não faz nada se a partida já acabou', () => {
    useGameStore.setState({ currentPhase: 'GAME_OVER', winner: 'p1' });
    useGameStore.getState().surrender();
    expect(useGameStore.getState().winner).toBe('p1');
  });
});

describe('relógio de xadrez', () => {
  // O tempo e CONTROLADO por inteiro, não lido do relógio real. A primeira
  // versão deste bloco tirava `Date.now()` real dentro do avanço, então 1ms
  // decorrido entre a âncora e o avanço fazia o delta ser 2501 em vez de 2500
  // — teste instável, que passou localmente e quebrou no CI.
  let relogio = 1_700_000_000_000;

  beforeEach(() => {
    relogio = 1_700_000_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => relogio);
  });
  afterEach(() => vi.restoreAllMocks());

  /** Avança o relógio controlado em `ms`, sem esperar de verdade. */
  const avanca = (ms: number) => { relogio += ms; };

  it('o primeiro tick só ancora o relógio, sem cobrar nada', () => {
    useGameStore.getState().tickClock();
    expect(useGameStore.getState().clockSince).not.toBeNull();
    expect(useGameStore.getState().players.p1.timeRemainingMs).toBe(MATCH_TIME_MS);
  });

  it('cobra o tempo real decorrido, não um tick fixo', () => {
    useGameStore.getState().tickClock(); // ancora
    avanca(2500);
    useGameStore.getState().tickClock();
    expect(useGameStore.getState().players.p1.timeRemainingMs).toBe(MATCH_TIME_MS - 2500);
    // o adversário não paga pelo turno alheio
    expect(useGameStore.getState().players.p2.timeRemainingMs).toBe(MATCH_TIME_MS);
  });

  it('não corre parado, no sandbox, nem durante animação', () => {
    for (const patch of [{ isTimerRunning: false }, { sandboxMode: true }, { isResolving: true }]) {
      useGameStore.setState({ isTimerRunning: true, sandboxMode: false, isResolving: false, clockSince: Date.now(), ...patch });
      avanca(3000);
      useGameStore.getState().tickClock();
      expect(useGameStore.getState().players.p1.timeRemainingMs).toBe(MATCH_TIME_MS);
      expect(useGameStore.getState().clockSince).toBeNull();
    }
  });

  it('em PvP só conta o próprio tempo — o do adversário vem por snapshot', () => {
    useGameStore.setState({ isPvP: true, myRole: 'p2', currentTurnPlayerId: 'p1', clockSince: Date.now() });
    avanca(3000);
    useGameStore.getState().tickClock();
    expect(useGameStore.getState().players.p1.timeRemainingMs).toBe(MATCH_TIME_MS);
  });

  it('zerar o relógio perde a partida', () => {
    useGameStore.setState({
      players: {
        ...useGameStore.getState().players,
        p1: { ...useGameStore.getState().players.p1, timeRemainingMs: 1000 },
      },
      currentTurnPlayerId: 'p1',
      clockSince: Date.now(),
    });
    avanca(1500);
    useGameStore.getState().tickClock();

    const state = useGameStore.getState();
    expect(state.players.p1.timeRemainingMs).toBe(0);
    expect(state.currentPhase).toBe('GAME_OVER');
    expect(state.winner).toBe('p2');
    expect(state.winReason).toBe('timeout');
  });
});

describe('limite de mão (store)', () => {
  const overLimit = ['unit_lanceiro', 'spl_raio', 'art_carvalho', 'unit_arqueiro', 'spl_meteoro', 'unit_cavaleiro'];

  it('triggerEndTurn para em END_PHASE e não passa a vez', () => {
    const state = useGameStore.getState();
    useGameStore.setState({
      players: { ...state.players, p1: { ...state.players.p1, hand: [...overLimit] } },
    });

    useGameStore.getState().triggerEndTurn();

    const after = useGameStore.getState();
    expect(after.currentPhase).toBe('END_PHASE');
    expect(after.currentTurnPlayerId).toBe('p1');
  });

  it('discardCard libera a vez quando a mão chega ao limite', () => {
    const state = useGameStore.getState();
    useGameStore.setState({
      players: { ...state.players, p1: { ...state.players.p1, hand: [...overLimit] } },
    });
    useGameStore.getState().triggerEndTurn();

    useGameStore.getState().discardCard('spl_meteoro');

    const after = useGameStore.getState();
    expect(after.currentPhase).toBe('MAIN_PHASE');
    expect(after.currentTurnPlayerId).toBe('p2');
    expect(after.players.p1.hand).toHaveLength(5);
    expect(after.players.p1.graveyard).toContain('spl_meteoro');
  });

  it('descarte inválido não quebra nem passa a vez', () => {
    const state = useGameStore.getState();
    useGameStore.setState({
      players: { ...state.players, p1: { ...state.players.p1, hand: [...overLimit] } },
    });
    useGameStore.getState().triggerEndTurn();

    useGameStore.getState().discardCard('carta_inexistente');

    const after = useGameStore.getState();
    expect(after.currentPhase).toBe('END_PHASE');
    expect(after.players.p1.hand).toHaveLength(6);
  });
});

describe('triggerEndTurn', () => {
  it('invalida animações pendentes e reinicia o cronômetro', () => {
    useGameStore.setState({ actionSeq: 7, isResolving: true, clockSince: Date.now() - 5000 });
    useGameStore.getState().triggerEndTurn();
    const state = useGameStore.getState();
    expect(state.actionSeq).toBe(8);
    expect(state.isResolving).toBe(false);
    expect(state.clockSince).toBeNull(); // o próximo tick reancora para o novo jogador
    expect(state.currentTurnPlayerId).toBe('p2');
  });
});

describe('recusa de invocação na interface', () => {
  it('diz o motivo no log e mantém a carta escolhida para outra tentativa', () => {
    const base = createInitialState();
    const rei = Object.values(base.boardUnits).find(u => u.playerId === 'p1' && u.unitClass === 'Rei')!;
    useGameStore.setState({
      ...base,
      language: 'pt',
      currentTurnPlayerId: 'p1',
      isPvP: false, myRole: null, sandboxMode: false,
      players: { ...base.players, p1: { ...base.players.p1, mana: 99, maxMana: 99, hand: ['hero_landsknecht'] } },
      logs: [],
      selectedCard: 'hero_landsknecht',
    });

    // Vizinha do rei, mas ocupada por um lanceiro seu — exatamente o caso
    // que o jogador relatou: "a casa adjacente onde quero colocar está ocupada".
    const vizinhaOcupada = Object.values(base.boardUnits)
      .find(u => u.id !== rei.id && getHexDistance(u.position, rei.position) === 1)!;
    expect(vizinhaOcupada).toBeDefined();
    useGameStore.getState().attemptPlayCard('hero_landsknecht', vizinhaOcupada.position);

    const depois = useGameStore.getState();
    expect(depois.logs.map(l => l.message).join(' ')).toMatch(/ocupada/i);
    // A carta continua escolhida: antes ela era desselecionada em silêncio.
    expect(depois.selectedCard).toBe('hero_landsknecht');
  });
});
