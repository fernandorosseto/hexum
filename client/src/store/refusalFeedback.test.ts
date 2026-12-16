/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { useGameStore } from './gameStore';
import { createInitialState } from 'shared';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';

/**
 * Uma recusa do motor precisa CHEGAR ao jogador.
 *
 * Os wrappers engolem o `throw` do motor — é de propósito, senão um clique
 * inválido derrubaria a UI. Mas por muito tempo a recusa parava num
 * `console.warn`: do lado de quem joga, o clique simplesmente não fazia nada,
 * e "a ação não fez nada" virou a classe de bug mais cara de investigar aqui
 * (a nota da §3.5 do CLAUDE.md manda olhar o console justamente por isso).
 * O caminho da carta já contava o motivo no log; movimento, ataque e cura não.
 */

function montar(units: ReturnType<typeof makeUnit>[]) {
  const base = makeState(units);
  useGameStore.setState({
    ...base,
    isPvP: false, myRole: null, currentPhase: 'MAIN_PHASE', winner: undefined,
    sandboxMode: false, actionSeq: 0, isResolving: false, logs: [],
    animatingUnits: {}, dyingUnits: {},
  });
}

const mensagens = () => useGameStore.getState().logs.map(l => l.message);

beforeEach(() => {
  useGameStore.setState({ ...createInitialState(), logs: [] });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('recusa do motor vira log', () => {
  it('movimento recusado explica o motivo', () => {
    montar([makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 0) })]);
    // Arqueiro anda 1; (3,-3) está longe demais.
    useGameStore.getState().attemptMove('arq', hex(3, -3), false);

    expect(useGameStore.getState().boardUnits.arq.position).toEqual(hex(0, 0));
    expect(mensagens()).toHaveLength(1);
    expect(mensagens()[0]).toMatch(/\w/);
  });

  it('ataque recusado explica o motivo', () => {
    montar([
      makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0) }),
      makeUnit({ id: 'longe', playerId: 'p2', position: hex(-3, 3) }),
    ]);
    // Cavaleiro é corpo a corpo; o alvo está a 3 de distância.
    useGameStore.getState().attemptAttack('cav', 'longe');

    expect(useGameStore.getState().boardUnits.longe.hp).toBe(5);
    expect(mensagens()).toHaveLength(1);
  });

  it('cura recusada explica o motivo', () => {
    montar([
      makeUnit({ id: 'cle', playerId: 'p1', unitClass: 'Clerigo', position: hex(0, 0) }),
      makeUnit({ id: 'inimigo', playerId: 'p2', hp: 2, position: hex(1, 0) }),
    ]);
    // Clérigo não cura inimigo.
    useGameStore.getState().attemptHeal('cle', 'inimigo');

    expect(useGameStore.getState().boardUnits.inimigo.hp).toBe(2);
    expect(mensagens()).toHaveLength(1);
  });

  it('ação aceita não vira log de erro', () => {
    montar([makeUnit({ id: 'arq', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 0) })]);
    useGameStore.getState().attemptMove('arq', hex(1, 0), false);

    expect(useGameStore.getState().boardUnits.arq.position).toEqual(hex(1, 0));
    // o log que sobra é o de sabor do movimento, não uma recusa
    expect(mensagens().some(m => /not your turn|out of|inválid|Inválid/i.test(m))).toBe(false);
  });
});
