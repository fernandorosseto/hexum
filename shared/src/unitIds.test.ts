import { describe, it, expect, afterEach } from 'vitest';
import { cloneGameState, playCard, createInitialState } from './gameEngine';
import { nextUnitId } from './unitIds';
import { makeState, makeUnit, hex } from './testUtils';
import { resetRng } from './rng';

afterEach(() => resetRng());

/** Rei do p1 no centro, com mana e a carta na mão. */
function prontoParaInvocar(carta: string) {
  const state = makeState([
    makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(0, 0) }),
    makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
  ]);
  state.players.p1 = { ...state.players.p1, mana: 99, maxMana: 99, hand: [carta] };
  return state;
}

describe('id de unidade é determinístico', () => {
  /**
   * O motivo é a busca, não a estética: `stateKey` do aiEngine inclui `u.id`.
   * Com id sorteado, simular a MESMA invocação a partir do MESMO estado dava
   * chaves diferentes e a tabela de transposição nunca reaproveitava o ramo.
   */
  it('a mesma invocação a partir do mesmo estado gera o mesmo id', () => {
    const state = prontoParaInvocar('hero_landsknecht');

    const a = playCard(state, 'p1', 'hero_landsknecht', hex(1, 0));
    const b = playCard(state, 'p1', 'hero_landsknecht', hex(1, 0));

    const idA = Object.keys(a.boardUnits).find(id => !state.boardUnits[id]);
    const idB = Object.keys(b.boardUnits).find(id => !state.boardUnits[id]);

    expect(idA).toBeDefined();
    expect(idA).toBe(idB);
  });

  it('invocações sucessivas não colidem', () => {
    let state = prontoParaInvocar('hero_landsknecht');
    state.players.p1 = { ...state.players.p1, hand: ['hero_landsknecht', 'hero_landsknecht'] };

    state = playCard(state, 'p1', 'hero_landsknecht', hex(1, 0));
    state = playCard(state, 'p1', 'hero_landsknecht', hex(0, 1));

    const ids = Object.keys(state.boardUnits);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(4);
  });

  it('a Muralha de Gelo nasce com três ids distintos', () => {
    const state = prontoParaInvocar('spl_muralha');
    const depois = playCard(state, 'p1', 'spl_muralha', hex(2, -1));

    const muralhas = Object.values(depois.boardUnits).filter(u => u.cardId === 'spl_muralha');
    expect(muralhas.length).toBeGreaterThan(1);
    expect(new Set(muralhas.map(u => u.id)).size).toBe(muralhas.length);
  });

  it('cloneGameState carrega o contador — senão o id se repetiria depois do clone', () => {
    const state = prontoParaInvocar('hero_landsknecht');
    const depois = playCard(state, 'p1', 'hero_landsknecht', hex(1, 0));

    expect(depois.unitSeq).toBeGreaterThan(state.unitSeq ?? 0);
    expect(cloneGameState(depois).unitSeq).toBe(depois.unitSeq);
  });

  it('nada de Math.random: dois estados iniciais dão as mesmas unidades', () => {
    const a = createInitialState();
    const b = createInitialState();
    expect(Object.keys(a.boardUnits).sort()).toEqual(Object.keys(b.boardUnits).sort());
  });

  it('o contador atrasado não sobrescreve unidade existente', () => {
    // Partida salva antes do campo: `unitSeq` ausente e o id u1_* já em uso.
    const state = makeState([makeUnit({ id: 'u1_lanceiro', position: hex(0, 0) })]);
    delete state.unitSeq;

    const id = nextUnitId(state, 'lanceiro');
    expect(id).not.toBe('u1_lanceiro');
    expect(state.boardUnits[id]).toBeUndefined();
  });
});
