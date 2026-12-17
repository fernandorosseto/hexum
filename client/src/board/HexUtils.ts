import type { HexCoordinates } from 'shared';
import { BOARD_RADIUS } from 'shared';
import { BICO_PARA_CIMA, TOPO_CHATO } from '../art/tokens';

export const HEX_SIZE = 120; // Aumentado proporcionalmente para preencher a tela com o raio 3

/**
 * A ORIENTAÇÃO da grade. São duas, e a melhor depende da FORMA da tela.
 *
 * Numa grade de raio R, medida em lados do hexágono:
 *
 * - de bico para cima ela mede `√3·(2R+1)` de largura por `3R+2` de altura
 *   (raio 3: 12,12 por 11) — mais LARGA do que alta;
 * - de topo chato é o transposto (11 por 12,12) — mais ALTA do que larga.
 *
 * Como o tabuleiro cresce até encostar na primeira borda, a orientação certa
 * é a que casa com a forma da caixa: em pé no celular (que é estreito e alto)
 * e deitada no desktop (onde sobra largura e falta altura). Escolher uma só
 * para as duas custa caro dos dois lados — medido a 390×760, a grade deitada
 * dava 363×328 px (43% da altura, com 166 px de vão vazio em cima) e em pé dá
 * 368×415; a 1280×800 é o contrário, e forçar a grade em pé encolhe a casa de
 * 49,5 para 44,9 px.
 *
 * O JOGO não sabe disto: `shared/src/hexMath.ts` é cúbico, e vizinhança,
 * distância e linha de visão não perguntam para que lado o hexágono aponta.
 * Isto aqui é desenho, e mora no cliente de propósito.
 */
export type Orientacao = 'topoChato' | 'bicoParaCima';

/** O lado longo e o lado curto da grade, em lados do hexágono. */
const LONGO = Math.sqrt(3) * (2 * BOARD_RADIUS + 1);
const CURTO = 3 * BOARD_RADIUS + 2;

/**
 * A orientação que rende a MAIOR casa numa caixa de `largura` por `altura`.
 *
 * Não é um ponto de corte por nome de aparelho: é a conta de qual das duas
 * encosta mais tarde na borda que limita. Com a caixa quadrada as duas dão o
 * mesmo, e o desempate é a deitada — a que o jogo sempre teve.
 */
export function orientacaoParaCaixa(largura: number, altura: number): Orientacao {
  if (!(largura > 0) || !(altura > 0)) return 'bicoParaCima';
  const deitada = Math.min(largura / LONGO, altura / CURTO);
  const emPe = Math.min(largura / CURTO, altura / LONGO);
  return emPe > deitada ? 'topoChato' : 'bicoParaCima';
}

let orientacaoAtual: Orientacao = 'bicoParaCima';

/**
 * Troca a orientação da grade. Quem chama é o `HexMap`, que é o único que
 * mede a caixa — e ele re-renderiza a própria subárvore em seguida, que é
 * onde vive todo mundo que projeta casa (tabuleiro, peças e efeitos).
 */
export function definirOrientacao(o: Orientacao): void { orientacaoAtual = o; }
export function orientacaoDoTabuleiro(): Orientacao { return orientacaoAtual; }

/** Coordenada cúbica -> pixel, numa orientação explícita. Função pura. */
export function projetar(hex: HexCoordinates, orientacao: Orientacao): { x: number; y: number } {
  return orientacao === 'topoChato'
    ? { x: HEX_SIZE * 3 / 2 * hex.q, y: HEX_SIZE * Math.sqrt(3) * (hex.r + hex.q / 2) }
    : { x: HEX_SIZE * Math.sqrt(3) * (hex.q + hex.r / 2), y: HEX_SIZE * 3 / 2 * hex.r };
}

/** O giro, em graus, que desenha o hexágono daquela orientação. */
export function giroDa(orientacao: Orientacao): number {
  return orientacao === 'topoChato' ? TOPO_CHATO : BICO_PARA_CIMA;
}

/** Coordenada cúbica -> pixel, na orientação que o tabuleiro está usando. */
export function hexToPixel(hex: HexCoordinates): { x: number; y: number } {
  return projetar(hex, orientacaoAtual);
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
