/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useGameStore } from './gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';

/**
 * Regressão do bug que fazia a IA parecer passiva na partida de verdade.
 *
 * Os wrappers de combate aplicam o estado final DENTRO da animação. O laço
 * `runAiTurn` julgava "a ação teve efeito?" logo depois de chamar o wrapper,
 * quando nada mudou ainda: lia todo ataque como sem efeito, encerrava o turno,
 * e o `actionSeq++` do fim de turno ainda cancelava a animação pendente. No
 * tabuleiro a IA andava e nunca batia.
 *
 * As medições de força rodavam `simulateAction` direto no motor e por isso
 * nunca tocaram neste caminho. Este teste roda o laço do cliente.
 */
describe('runAiTurn pelo caminho do cliente', () => {
  const somaHpP1 = () => Object.values(useGameStore.getState().boardUnits)
    .filter(u => u.playerId === 'p1')
    .reduce((total, u) => total + u.hp, 0);

  let avisos: string[];

  beforeEach(() => {
    avisos = [];
    // A execução real sorteia (procs, ids, texto de log). Sem travar o RNG o
    // teste fica instável e deixa de valer como rede.
    setRng(() => 0.999);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => { avisos.push(args.join(' ')); });

    const base = makeState([
      makeUnit({ id: 'a2', playerId: 'p2', unitClass: 'Cavaleiro', position: hex(0, 0), canAttack: true, canMove: true }),
      makeUnit({ id: 'v1', playerId: 'p1', unitClass: 'Lanceiro', hp: 4, position: hex(1, 0) }),
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
    ]);
    base.currentTurnPlayerId = 'p2';
    useGameStore.setState({
      ...base, isPvP: false, myRole: null, isVsAI: true, sandboxMode: false,
      actionSeq: 0, isResolving: false, isAiThinking: false, isAutoPlay: false,
      difficulty: 'normal', isTimerRunning: false, clockSince: null,
    });
  });

  afterEach(() => { vi.restoreAllMocks(); resetRng(); });

  it('o ataque da IA chega ao tabuleiro em vez de ser cancelado', async () => {
    const antes = somaHpP1();
    await useGameStore.getState().runAiTurn();
    expect(somaHpP1()).toBeLessThan(antes);
  }, 30_000);

  it('não lê a própria ação animada como "sem efeito"', async () => {
    await useGameStore.getState().runAiTurn();
    expect(avisos.filter(a => a.includes('sem efeito'))).toEqual([]);
    expect(useGameStore.getState().currentTurnPlayerId).toBe('p1');
  }, 30_000);
});
