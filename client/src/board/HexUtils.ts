import type { HexCoordinates } from 'shared';
import { BOARD_RADIUS } from 'shared';
import { TOPO_CHATO } from '../art/tokens';

export const HEX_SIZE = 120; // Aumentado proporcionalmente para preencher a tela com o raio 3

/**
 * A ORIENTAÇÃO da grade: TOPO CHATO, em toda tela.
 *
 * Numa grade de raio R, medida em lados do hexágono:
 *
 * - de bico para cima ela mede `√3·(2R+1)` de largura por `3R+2` de altura
 *   (raio 3: 12,12 por 11) — mais LARGA do que alta;
 * - de topo chato é o transposto (11 por 12,12) — mais ALTA do que larga.
 *
 * O tabuleiro cresce até encostar na primeira borda, então a forma da tela
 * decide quanto cada uma rende: a deitada aproveita a largura, a em pé
 * aproveita a altura. Houve uma versão que ESCOLHIA por forma de caixa, e ela
 * rendia 9% a mais de casa no desktop — mas trocava a forma do tabuleiro
 * entre aparelhos, e girava a grade ao vivo quando a janela mudava de forma.
 * O tabuleiro é a cara do jogo: ele é o mesmo em toda tela, e a conta de
 * aproveitamento perde para isso. Veja a entrada da §4 em `Armadilhas.md`.
 *
 * Quem ganha com o topo chato é o celular, onde a tela é estreita e alta e
 * sobra altura — que é o aparelho em que o jogo é jogado de pé, com uma mão.
 *
 * O JOGO não sabe disto: `shared/src/hexMath.ts` é cúbico, e vizinhança,
 * distância e linha de visão não perguntam para que lado o hexágono aponta.
 * Isto aqui é desenho, e mora no cliente de propósito.
 */
export const GIRO_DO_TABULEIRO = TOPO_CHATO;

/** A grade em lados do hexágono: mais ALTA do que larga. */
export const GRADE_LARGURA = 3 * BOARD_RADIUS + 2;
export const GRADE_ALTURA = Math.sqrt(3) * (2 * BOARD_RADIUS + 1);

/**
 * Coordenada cúbica -> pixel. Função pura, e a ÚNICA projeção do cliente:
 * tabuleiro, peças, efeitos e navegação por teclado passam todos por aqui.
 */
export function hexToPixel(hex: HexCoordinates): { x: number; y: number } {
  return {
    x: HEX_SIZE * 3 / 2 * hex.q,
    y: HEX_SIZE * Math.sqrt(3) * (hex.r + hex.q / 2),
  };
}

// Gera um raio estrito de hexágonos a partir do centro (0,0)
export function generateHexMap(radius: number): HexCoordinates[] {
  const hexes: HexCoordinates[] = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      hexes.push({ q, r, s: -q - r });
    }
  }
  return hexes;
}
