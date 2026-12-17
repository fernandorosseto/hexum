import type { HexCoordinates, Unit } from 'shared';

/**
 * Navegação de teclado no tabuleiro — a parte PURA.
 *
 * O problema do hexágono é que ele tem SEIS vizinhos e o teclado tem quatro
 * setas. Mapear seis teclas (a "cruz hexagonal" QWE/ASD dos roguelikes) obriga
 * o jogador a aprender a orientação do tabuleiro antes de conseguir andar.
 *
 * A saída é não pensar em coordenada e sim em TELA: a seta leva o cursor ao
 * hexágono mais próximo NAQUELA direção visual. Funciona com qualquer
 * orientação de grade, não precisa de tabela de direções, e é o que o jogador
 * já espera de uma seta.
 *
 * Nada aqui toca no estado do jogo: o teclado só move um cursor e, no Enter,
 * chama o MESMO `handleHexClick` do mouse. Regra nenhuma é duplicada.
 */

export type Direcao = 'cima' | 'baixo' | 'esquerda' | 'direita';

type Ponto = { x: number; y: number };

/** Distância em coordenadas cúbicas. */
function distancia(a: HexCoordinates, b: HexCoordinates): number {
  return Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs((-a.q - a.r) - (-b.q - b.r)));
}

/**
 * Hexágono vizinho na direção pedida, ou `null` se a seta sairia do tabuleiro.
 *
 * O cursor anda de VIZINHO em vizinho, nunca pulando casa: não existe vizinho
 * exatamente na direção de uma das quatro setas, e deixar a seta ir ao
 * hexágono alinhado (que fica duas casas adiante) parecia um salto.
 *
 * Em DUAS das quatro setas existem sempre dois candidatos, um para cada lado,
 * e qual par depende da orientação da grade: de topo chato (a nossa) são a
 * esquerda e a direita; de bico para cima eram cima e baixo. Por isso o
 * desempate não pergunta a orientação — ele usa sempre o EIXO PERPENDICULAR
 * ao da seta.
 *
 * O desempate é o do cursor de editor de texto: guarda-se a coordenada
 * perpendicular de onde o movimento começou (`preferida`) e escolhe-se o
 * vizinho mais perto dela. Assim ir e voltar devolve o cursor à casa de
 * origem, em vez de fazê-lo escorregar na diagonal a cada tecla.
 */
export function hexNaDirecao(
  origem: HexCoordinates,
  direcao: Direcao,
  hexes: HexCoordinates[],
  pixelDe: (h: HexCoordinates) => Ponto,
  preferida?: number,
): HexCoordinates | null {
  const base = pixelDe(origem);
  const vertical = direcao === 'cima' || direcao === 'baixo';
  // Perpendicular à seta: x para quem sobe, y para quem anda de lado.
  const ancora = preferida ?? (vertical ? base.x : base.y);

  let melhor: HexCoordinates | null = null;
  let melhorNota = Infinity;

  for (const hex of hexes) {
    if (distancia(hex, origem) !== 1) continue;
    const p = pixelDe(hex);
    const dx = p.x - base.x;
    const dy = p.y - base.y;

    // Tem que avançar de verdade na direção da seta.
    const avanco = vertical
      ? (direcao === 'cima' ? -dy : dy)
      : (direcao === 'direita' ? dx : -dx);
    if (avanco <= 0.001) continue;

    // O mais perto da âncora perpendicular: a coluna de partida para quem
    // sobe, a fileira de partida para quem anda de lado.
    const nota = vertical ? Math.abs(p.x - ancora) : Math.abs(p.y - ancora);

    // No PRIMEIRO passo os dois candidatos empatam — eles são simétricos em
    // torno da âncora, que ainda é a casa de partida. Deixar a ordem do mapa
    // decidir faria o cursor depender de como `generateHexMap` varre o
    // tabuleiro, que é detalhe de implementação. O desempate é a coordenada:
    // o de cima primeiro, e depois o da esquerda. A partir do segundo passo
    // a âncora já resolve sozinha, e o cursor anda reto.
    const empata = Math.abs(nota - melhorNota) <= 0.001;
    const ganha = empata
      ? melhor === null || (hex.r !== melhor.r ? hex.r < melhor.r : hex.q < melhor.q)
      : nota < melhorNota;

    if (ganha) {
      melhorNota = Math.min(nota, melhorNota);
      melhor = hex;
    }
  }

  return melhor;
}

/**
 * Próxima unidade do jogador que AINDA PODE AGIR.
 *
 * É o atalho que mais vale num tático de turno: responde "quem eu ainda não
 * mexi?" sem o jogador ter que varrer o tabuleiro com o olho. Percorre em
 * ordem estável (a de leitura, de cima para baixo) e dá a volta no fim.
 */
export function proximaUnidadeAtiva(
  boardUnits: Record<string, Unit>,
  playerId: string,
  atualId: string | null,
  ordemDe: (u: Unit) => number,
  passo: 1 | -1 = 1,
): Unit | null {
  const minhas = Object.values(boardUnits)
    .filter(u => u.playerId === playerId && u.unitClass !== 'Estrutura')
    .filter(u => u.canMove || u.canAttack)
    .sort((a, b) => ordemDe(a) - ordemDe(b));

  if (minhas.length === 0) return null;

  const i = atualId ? minhas.findIndex(u => u.id === atualId) : -1;
  if (i === -1) return passo === 1 ? minhas[0] : minhas[minhas.length - 1];

  const proximo = (i + passo + minhas.length) % minhas.length;
  return minhas[proximo];
}
