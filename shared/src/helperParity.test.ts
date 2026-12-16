import { describe, it, expect, afterEach } from 'vitest';
import {
  cloneGameState, moveTo, playCard, getValidMoveCoordinates, getValidSpawnCoordinates,
} from './gameEngine';
import { RAIO_MAX_DIST_FROM_KING } from './spellHandlers';
import { getHexDistance, isInsideBoard, BOARD_RADIUS } from './hexMath';
import { makeState, makeUnit, hex } from './testUtils';
import { setRng, resetRng } from './rng';
import { SPELLS } from './cardLibrary';
import type { GameState } from './types';

afterEach(() => resetRng());

/** Todos os hexágonos do tabuleiro. */
function todosOsHexes() {
  const out = [];
  for (let q = -BOARD_RADIUS; q <= BOARD_RADIUS; q++) {
    for (let r = Math.max(-BOARD_RADIUS, -q - BOARD_RADIUS); r <= Math.min(BOARD_RADIUS, -q + BOARD_RADIUS); r++) {
      out.push(hex(q, r));
    }
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════
//  §3.2: a regra não pode viver só no helper de UI — nem só no motor.
//  Estes testes varrem os dois lados e exigem que concordem.
// ══════════════════════════════════════════════════════════════════

describe('getValidMoveCoordinates concorda com moveTo', () => {
  const classes = ['Rei', 'Lanceiro', 'Cavaleiro', 'Arqueiro', 'Clerigo', 'Alquimista'] as const;

  it('nunca oferece casa fora do tabuleiro, de nenhuma casa, para nenhuma classe', () => {
    const fora: string[] = [];
    for (const unitClass of classes) {
      for (const pos of todosOsHexes()) {
        for (const especial of [false, true]) {
          const state = makeState([makeUnit({ id: 'u', unitClass, position: pos })]);
          for (const alvo of getValidMoveCoordinates(state, 'u', especial)) {
            if (!isInsideBoard(alvo)) fora.push(`${unitClass}@${pos.q},${pos.r} -> ${alvo.q},${alvo.r}`);
          }
        }
      }
    }
    expect(fora).toEqual([]);
  });

  it('toda casa oferecida é de fato aceita pelo motor', () => {
    const recusadas: string[] = [];
    for (const unitClass of classes) {
      for (const pos of todosOsHexes()) {
        const state = makeState([makeUnit({ id: 'u', unitClass, position: pos })]);
        for (const alvo of getValidMoveCoordinates(state, 'u', false)) {
          try {
            moveTo(state, 'u', alvo, false);
          } catch (err) {
            recusadas.push(`${unitClass}@${pos.q},${pos.r} -> ${alvo.q},${alvo.r}: ${(err as Error).message}`);
          }
        }
      }
    }
    expect(recusadas).toEqual([]);
  });

  it('a unidade no canto enxerga menos casas que a do centro', () => {
    const centro = makeState([makeUnit({ id: 'u', unitClass: 'Cavaleiro', position: hex(0, 0) })]);
    const canto = makeState([makeUnit({ id: 'u', unitClass: 'Cavaleiro', position: hex(3, -3) })]);
    // Antes da correção as duas devolviam a MESMA quantidade: o losango de busca
    // era cego para a borda.
    expect(getValidMoveCoordinates(canto, 'u').length)
      .toBeLessThan(getValidMoveCoordinates(centro, 'u').length);
  });
});

describe('getValidSpawnCoordinates concorda com playCard', () => {
  /**
   * Rei de cada lado nos cantos opostos (distância 6, o máximo do tabuleiro),
   * mais um inimigo colado no Rei inimigo — longe demais para a Cadeia.
   */
  function estadoComAlvoDistante(): GameState {
    const state = makeState([
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
      makeUnit({ id: 'perto', playerId: 'p2', position: hex(2, -2) }),
    ]);
    state.players.p1 = { ...state.players.p1, mana: 99, maxMana: 99 };
    return state;
  }

  it('Cadeia de Relâmpagos não realça inimigo fora do alcance do Rei', () => {
    const state = estadoComAlvoDistante();
    const dist = getHexDistance(state.boardUnits.k1.position, state.boardUnits.k2.position);
    expect(dist).toBeGreaterThan(RAIO_MAX_DIST_FROM_KING);

    const alvos = getValidSpawnCoordinates(state, 'p1', 'spl_raio');
    // o Rei inimigo, a 6 de distância, some; o inimigo a 1 continua
    expect(alvos).not.toContainEqual(state.boardUnits.k2.position);
    expect(alvos).toContainEqual(state.boardUnits.perto.position);
  });

  it('Raízes da Terra não tem alcance e continua realçando o inimigo distante', () => {
    const state = estadoComAlvoDistante();
    const alvos = getValidSpawnCoordinates(state, 'p1', 'spl_raizes');
    expect(alvos).toContainEqual(state.boardUnits.k2.position);
  });

  it('no Sandbox o alcance da Cadeia não se aplica, como no handler', () => {
    const state = { ...estadoComAlvoDistante(), sandboxMode: true };
    expect(getValidSpawnCoordinates(state, 'p1', 'spl_raio'))
      .toContainEqual(state.boardUnits.k2.position);
  });

  it('todo feitiço: cada casa realçada é aceita pelo motor', () => {
    setRng(() => 0.999); // nada de efeito probabilístico no meio da varredura
    const recusadas: string[] = [];

    for (const spell of SPELLS) {
      const base = estadoComAlvoDistante();
      base.players.p1 = { ...base.players.p1, hand: [spell.id] };

      for (const alvo of getValidSpawnCoordinates(base, 'p1', spell.id)) {
        try {
          playCard(cloneGameState(base), 'p1', spell.id, alvo);
        } catch (err) {
          recusadas.push(`${spell.id} -> ${alvo.q},${alvo.r}: ${(err as Error).message}`);
        }
      }
    }

    expect(recusadas).toEqual([]);
  });
});
