import type { GameState } from './types';

/**
 * Id de unidade DETERMINÍSTICO: contador que mora no próprio estado.
 *
 * Antes era `u_${Math.random().toString(36).substr(2,5)}_${classe}`, e isso
 * custava poda à busca. `stateKey` (aiEngine) inclui `u.id`, então simular o
 * MESMO `PLAY_CARD` a partir do MESMO estado gerava chaves diferentes a cada
 * vez: a tabela de transposição nunca reaproveitava esses ramos, e dois nós
 * idênticos eram avaliados do zero.
 *
 * O contador não pode ser global do módulo pelo mesmo motivo — ele avançaria
 * entre simulações. Tem que ser função do estado: mesma posição + mesma ação =
 * mesmo id.
 *
 * O laço de colisão existe para partidas salvas antes deste campo (`unitSeq`
 * ausente, ids no formato antigo) e para qualquer estado vindo da rede com o
 * contador atrasado.
 */
export function nextUnitId(state: GameState, suffix: string): string {
  let seq = state.unitSeq ?? 0;
  let id: string;
  do {
    seq += 1;
    id = `u${seq}_${suffix}`;
  } while (state.boardUnits[id]);
  state.unitSeq = seq;
  return id;
}
