/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useGameStore, ladoDoJogador } from './gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';
import { MATCH_TIME_MS } from 'shared';

/**
 * O FIM DA PARTIDA DIZ POR QUE ACABOU, E DIZ NO IDIOMA DA PESSOA.
 *
 * Dois defeitos relatados juntos, e eles têm causas diferentes:
 *
 *  1. "o log tá só em inglês". `addCombatLog` sempre traduziu (lê
 *     `state.language`), mas `addLog` recebe TEXTO PRONTO — e a linha mais
 *     repetida do log, a de fim de turno, estava cravada em inglês. Uma por
 *     turno é o bastante para a narração inteira parecer não traduzida.
 *  2. "não tem o motivo da derrota no log". A partida terminava em silêncio:
 *     `winner` e `winReason` entravam no estado, a tela de fim subia, e o log
 *     parava no meio de um ataque qualquer.
 */
describe('o log do fim de partida', () => {
  beforeEach(() => {
    setRng(() => 0.999);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
  });
  afterEach(() => { resetRng(); vi.restoreAllMocks(); vi.useRealTimers(); });

  const linhas = () => useGameStore.getState().logs.map(l => l.message);

  const montarReiEmPerigo = (lang: 'en' | 'pt') => {
    const base = makeState([
      makeUnit({ id: 'a1', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0), attack: 9, canAttack: true }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(1, 0), hp: 1, maxHp: 6 }),
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(-3, 3) }),
    ]);
    base.currentTurnPlayerId = 'p1';
    useGameStore.setState({
      ...base, language: lang, logs: [], isVsAI: true, sandboxMode: false,
      currentPhase: 'MAIN_PHASE', winner: null, winReason: undefined,
    } as never);
  };

  const matarORei = () => {
    vi.useFakeTimers();
    useGameStore.getState().attemptAttack('a1', 'k2');
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
  };

  it('diz O MOTIVO quando o rei cai, em português', () => {
    montarReiEmPerigo('pt');
    matarORei();
    expect(linhas().some(l => l.includes('O Rei caiu'))).toBe(true);
  });

  it('e em inglês, quando é esse o idioma', () => {
    montarReiEmPerigo('en');
    matarORei();
    expect(linhas().some(l => l.includes('The King has fallen'))).toBe(true);
  });

  it('o anúncio vem DEPOIS do golpe que matou, não antes', () => {
    montarReiEmPerigo('pt');
    matarORei();
    const golpe = linhas().findIndex(l => l.includes('sucumbiu'));
    const fim = linhas().findIndex(l => l.includes('Fim de partida'));
    expect(golpe).toBeGreaterThanOrEqual(0);
    expect(fim).toBeGreaterThan(golpe);
  });

  it('diz QUEM venceu, pela cor que o tabuleiro pinta', () => {
    montarReiEmPerigo('pt');
    matarORei();
    expect(linhas().some(l => l.includes('Azul venceu'))).toBe(true);
    expect(useGameStore.getState().winner).toBe('p1');
  });

  it('anuncia UMA vez só', () => {
    montarReiEmPerigo('pt');
    matarORei();
    expect(linhas().filter(l => l.includes('Fim de partida'))).toHaveLength(1);
  });

  it('o relógio zerado também diz por quê', () => {
    const base = makeState([
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(-3, 3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(3, -3) }),
    ]);
    base.currentTurnPlayerId = 'p1';
    base.players.p1.timeRemainingMs = 50;
    useGameStore.setState({
      ...base, language: 'pt', logs: [], isVsAI: false, isAutoPlay: false,
      sandboxMode: false, currentPhase: 'MAIN_PHASE', winner: null,
      winReason: undefined, isResolving: false, isPvP: false,
      isTimerRunning: true, clockSince: Date.now() - MATCH_TIME_MS,
    } as never);
    vi.useFakeTimers();
    // O relógio é de xadrez e o cliente mede DELTA de `Date.now()` (§4): o
    // `clockSince` lá atrás é o tempo real que a pessoa levou para jogar.
    useGameStore.getState().tickClock();
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
    expect(useGameStore.getState().winReason).toBe('timeout');
    expect(linhas().some(l => l.includes('Tempo esgotado'))).toBe(true);
  });

  it('a linha de fim de turno é traduzida — era ela o "log só em inglês"', () => {
    const base = makeState([
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(-3, 3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(3, -3) }),
    ]);
    base.currentTurnPlayerId = 'p1';
    useGameStore.setState({
      ...base, language: 'pt', logs: [], isVsAI: false, isAutoPlay: false,
      sandboxMode: false, currentPhase: 'MAIN_PHASE', winner: null,
      winReason: undefined, isTimerRunning: false, clockSince: null,
    } as never);
    useGameStore.getState().triggerEndTurn();
    expect(linhas().some(l => l.includes('Turno do Azul encerrado'))).toBe(true);
    expect(linhas().some(l => /turn ended/.test(l))).toBe(false);
  });

  it('o lado sai de um lugar só, e é o par que o tabuleiro pinta', () => {
    expect(ladoDoJogador('p1', 'pt')).toBe('Azul');
    expect(ladoDoJogador('p2', 'pt')).toBe('Vermelho');
    expect(ladoDoJogador('p1', 'en')).toBe('Blue');
    expect(ladoDoJogador('p2', 'en')).toBe('Red');
  });
});
