import { describe, it, expect, vi, afterEach } from 'vitest';
import { makeState, makeUnit, hex } from './testUtils';
import { resetRng } from './rng';

/**
 * Fiação da informação oculta.
 *
 * A regra é: `getBestAction` planeja sobre `redactStateFor`, nunca sobre o
 * estado cru. Testar isso pelo COMPORTAMENTO não funciona — foi medido: a mão
 * do adversário entra na eval só pelo termo de economia (10 + custo×25), que é
 * pequeno perto de uma peça (~600), então na maioria das posições o argmax não
 * muda e um teste de "escolheu a mesma jogada" passa até com a trapaça de
 * volta. Então o que se tranca aqui é a CHAMADA: quem apagar a redação do
 * `getBestAction` quebra este arquivo.
 *
 * Vive num arquivo próprio porque troca o módulo `gameEngine` inteiro por uma
 * cópia espiada, e isso não pode vazar para os outros testes.
 */
vi.mock('./gameEngine', async (importOriginal) => {
  const real = await importOriginal<typeof import('./gameEngine')>();
  return {
    ...real,
    redactStateFor: vi.fn(real.redactStateFor),
    shuffleOwnDeck: vi.fn(real.shuffleOwnDeck),
  };
});

const { getBestAction } = await import('./aiEngine');
const { redactStateFor, shuffleOwnDeck } = await import('./gameEngine');

afterEach(() => { vi.clearAllMocks(); resetRng(); });

describe('a busca da IA planeja sobre o estado redigido', () => {
  const posicao = () => {
    const state = makeState([
      makeUnit({ id: 'k1', unitClass: 'Rei', position: hex(0, 0) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'c2', playerId: 'p2', unitClass: 'Cavaleiro', position: hex(2, -1) }),
    ]);
    state.currentTurnPlayerId = 'p2';
    state.players.p1 = { ...state.players.p1, hand: ['spl_meteoro'] };
    return state;
  };

  it('redige o estado pelo ponto de vista de quem está pensando', () => {
    getBestAction(posicao(), 'p2', { maxDepth: 1, timeBudgetMs: 500 });

    expect(redactStateFor).toHaveBeenCalledTimes(1);
    expect(vi.mocked(redactStateFor).mock.calls[0][1]).toBe('p2');
  });

  it('embaralha o próprio baralho: não pode saber o que vai comprar', () => {
    getBestAction(posicao(), 'p2', { maxDepth: 1, timeBudgetMs: 500 });

    expect(shuffleOwnDeck).toHaveBeenCalledTimes(1);
    expect(vi.mocked(shuffleOwnDeck).mock.calls[0][1]).toBe('p2');
  });

  it('não esconde nada quando a medição pede o estado aberto', () => {
    getBestAction(posicao(), 'p2', { maxDepth: 1, timeBudgetMs: 500, omniscient: true });
    expect(redactStateFor).not.toHaveBeenCalled();
    expect(shuffleOwnDeck).not.toHaveBeenCalled();
  });
});
