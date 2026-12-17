/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';
import { useGameStore } from '../store/gameStore';

/**
 * O INTERRUPTOR DESLIGADO, COBERTO MESMO COM O JOGO LIGADO.
 *
 * Espelho exato de `store/presentation.test.ts`: lá a coreografia entra
 * forçada em `true` para guardar o caminho ligado; aqui ela entra forçada em
 * `false` para guardar o caminho desligado. As duas redes precisam estar vivas
 * ao mesmo tempo, porque `ANIMACOES_LIGADAS` é uma linha só e qualquer um dos
 * dois lados pode ser o próximo a valer.
 *
 * O que estes testes trancam é a promessa que permitiu desligar a animação por
 * uma fase inteira: **desligar não muda UMA regra**. Se um dia alguém voltar a
 * pendurar efeito de jogo num `setTimeout` de animação, é aqui que quebra.
 */
vi.mock('../art/motion', async (original) => ({
  ...(await original<typeof import('../art/motion')>()),
  ANIMACOES_LIGADAS: false,
}));

describe('com a animação desligada, o jogo continua exato', () => {
  beforeEach(() => {
    setRng(() => 0.999);
    vi.useFakeTimers();
    useGameStore.setState({
      ...makeState([
        makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0) }),
        makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 1, maxHp: 5, position: hex(1, 0) }),
        makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
        makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
      ]),
      isPvP: false, myRole: null, sandboxMode: false,
      actionSeq: 0, isResolving: false, dyingUnits: {}, animatingUnits: {},
      activeThrust: null, selectedHex: null, selectedCard: null,
      isTimerRunning: false, clockSince: null,
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); resetRng(); });

  it('o alvo morre igual, e morre na hora', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
  });

  it('não há corpo a segurar na tela, porque não há animação de morte', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().dyingUnits).toEqual({});
  });

  it('o clique não trava: `isResolving` não sobe', () => {
    // É isto que derrubava o turno da IA de 12–16s para ~1s. O tempo era
    // ritmo de apresentação, nunca cálculo (CLAUDE.md §4).
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().isResolving).toBe(false);
  });

  it('o jogador continua sendo informado: o log do golpe chega', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect((useGameStore.getState().logs ?? []).length).toBeGreaterThan(0);
  });

  it('nenhum timer pendente mexe em nada depois', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    const antes = JSON.stringify(useGameStore.getState().boardUnits);
    vi.advanceTimersByTime(5000);
    expect(JSON.stringify(useGameStore.getState().boardUnits)).toBe(antes);
  });
});
