import { describe, it } from 'vitest';
import { createInitialState, endTurn } from './gameEngine';
import { getBestAction, simulateAction } from './aiEngine';

/**
 * Bancada de medição da IA. NÃO roda no `npm test` nem no CI: são centenas de
 * partidas, minutos de CPU, e o resultado é um número para ler, não uma
 * asserção que possa falhar.
 *
 *   MEASURE_N=200 MEASURE_DEPTH=3 npx vitest run src/measure.test.ts \
 *     --reporter=verbose --root shared
 *
 * Substitui os scripts soltos que viviam na raiz e ninguém rodava. Serviu para
 * medir o que a informação oculta custa em força (§6 do CLAUDE.md); serve para
 * a próxima pergunta de balanceamento — limite de mão 5 contra 6 contra 7,
 * tamanho do tabuleiro, quem começa.
 */
const N = Number(process.env.MEASURE_N ?? 0);
const DEPTH = Number(process.env.MEASURE_DEPTH ?? 3);

function partida(quemEspia: 'p1' | 'p2'): string | undefined {
  let state = createInitialState();
  let turns = 0;
  while (state.currentPhase !== 'GAME_OVER' && turns < 60) {
    const me = state.currentTurnPlayerId;
    let guard = 0;
    while (state.currentTurnPlayerId === me && state.currentPhase !== 'GAME_OVER' && guard++ < 25) {
      const action = getBestAction(state, me, {
        maxDepth: DEPTH, timeBudgetMs: 2000, omniscient: me === quemEspia,
      });
      if (!action) break;
      const next = simulateAction(state, me, action);
      if (!next) break;
      state = next;
    }
    if (state.currentTurnPlayerId === me && state.currentPhase !== 'GAME_OVER') state = endTurn(state);
    turns++;
  }
  return state.winner;
}

describe.skipIf(N <= 0)('custo da informação oculta', () => {
  it(`${N} partidas, profundidade ${DEPTH}: quem espia contra quem não espia`, () => {
    let vitoriasEspiao = 0, vitoriasHonesto = 0, semVencedor = 0;
    const t0 = Date.now();
    for (let i = 0; i < N; i++) {
      // Alterna o lado: a vantagem do p1 não pode contaminar a medição.
      const espiao = i % 2 === 0 ? 'p1' : 'p2';
      const w = partida(espiao);
      if (!w) semVencedor++;
      else if (w === espiao) vitoriasEspiao++;
      else vitoriasHonesto++;
    }
    const n = vitoriasEspiao + vitoriasHonesto;
    const taxa = n ? vitoriasEspiao / n : 0;
    const erro = n ? 1.96 * Math.sqrt(taxa * (1 - taxa) / n) : 0;
    console.log(`RESULTADO espiao=${vitoriasEspiao} honesto=${vitoriasHonesto} sem_vencedor=${semVencedor}`);
    console.log(`TAXA espiao ${(taxa * 100).toFixed(1)}% (IC95 ${((taxa - erro) * 100).toFixed(1)}–${((taxa + erro) * 100).toFixed(1)}) em ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }, 3_000_000);
});
