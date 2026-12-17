import React from 'react';
import { caminhoDoAroEntalhado } from './aro';

interface Props {
  /** Raio da medalha, em unidades do SVG do tabuleiro. */
  raio: number;
  /** Cor do aro. Vem de `esmalteDe(playerId).claro`, como o aro liso. */
  cor: string;
  /** Mesma espessura do aro liso, para os dois jogadores pesarem igual. */
  espessura: number;
  opacity?: number;
}

/**
 * Os dentes do aro do p2, desenhados POR CIMA do aro liso.
 *
 * Por que por cima e não no lugar: o disco de esmalte continua sendo um
 * `<circle>` — o gradiente, a transição de "exausto" e o véu de enjoo todos
 * contam com isso. Os dentes são um segundo traço, concêntrico, que só
 * acrescenta contorno. Trocar o círculo por polígono mexeria em quatro
 * elementos para ganhar nada.
 *
 * Centro em (0,0), como todo o resto da peça.
 */
export const AroEntalhado: React.FC<Props> = ({ raio, cor, espessura, opacity = 1 }) => (
  <path
    d={caminhoDoAroEntalhado(raio)}
    fill="none"
    stroke={cor}
    strokeWidth={espessura}
    strokeLinejoin="miter"
    opacity={opacity}
    data-aro="entalhado"
  />
);
