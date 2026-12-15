import type { Unit } from 'shared';

/**
 * Qual unidade DESENHAR numa casa, e se ela é um corpo.
 *
 * Separação simulação/apresentação: o motor tira o morto de `boardUnits` no
 * instante do golpe, e `dyingUnits` é a camada de vista que segura o corpo até
 * a animação acabar. Unidade viva sempre ganha da defunta — o Cavaleiro e o
 * Assassino avançam para a casa do alvo abatido, e quem está lá de verdade é
 * quem tem que aparecer.
 *
 * `ehCorpo` existe para apagar o realce da casa enquanto o corpo está nela.
 * Para o motor a casa já está livre (e o clique continua valendo), mas acender
 * por baixo de um cadáver parece bug.
 *
 * Isto é só desenho. O caminho de CLIQUE (`HexMap`) não consulta `dyingUnits`
 * de propósito: corpo não se seleciona nem se ataca.
 */
export function unidadeDesenhadaEm(
  q: number,
  r: number,
  boardUnits: Record<string, Unit>,
  dyingUnits: Record<string, Unit>,
): { unit: Unit | undefined; ehCorpo: boolean } {
  const naCasa = (u: Unit) => u.position.q === q && u.position.r === r;

  const viva = Object.values(boardUnits).find(naCasa);
  if (viva) return { unit: viva, ehCorpo: false };

  const corpo = Object.values(dyingUnits).find(naCasa);
  return { unit: corpo, ehCorpo: !!corpo };
}
