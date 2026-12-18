import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { esmalteDe } from '../art/tokens';

/**
 * O CORTE: o golpe indo do atacante ao alvo.
 *
 * UM componente para os quatro golpes que existiam em quatro arquivos
 * (`CleaveSlash`, `OverheadSlash`, `ShadowSlash`, `SpearAnimation`, somando
 * 550 linhas). A diferença entre eles é a FORMA do traço, não um efeito novo —
 * e forma é dado, como o glifo da peça é dado em `glyphMap`.
 *
 * O desenho é feito num sistema de coordenadas canônico: o ALVO na origem e o
 * atacante à esquerda, a `-d` pixels. O `rotate` externo é que põe o golpe na
 * direção certa, e o espelhamento em Y quando o golpe vem da direita impede o
 * arco de virar de cabeça para baixo e cruzar por cima do badge de vida.
 *
 * A cor é o ESMALTE de quem golpeia: o corte diz de quem é o golpe, como o
 * aro da medalha diz de quem é a peça.
 */
export type VarianteDeCorte = 'lamina' | 'haste' | 'adaga' | 'pesado';

/** O traço de cada arma, com o alvo na origem e o atacante em (-d, 0). */
function tracoDe(variante: VarianteDeCorte, d: number): { caminho: string; grossura: number } {
  const recuo = Math.max(48, d * 0.45);
  switch (variante) {
    // Lâmina: um arco largo varrendo a face da medalha sem cobrir o badge.
    case 'lamina':
      return { caminho: `M ${-recuo},-72 A 96,96 0 0 1 ${-recuo},48`, grossura: 13 };
    // Haste: a estocada reta do Lanceiro — a arma atravessa o espaço.
    case 'haste':
      return { caminho: `M ${-d * 0.8},0 L -26,0`, grossura: 11 };
    // Adaga: dois riscos curtos cruzados em cima do alvo.
    case 'adaga':
      return { caminho: 'M -58,-52 L 32,36 M -58,44 L 32,-44', grossura: 9 };
    // Pesado: o arco de cima para baixo do Cavaleiro, passando sobre a medalha sem cruzar o badge.
    case 'pesado':
      return { caminho: `M ${-recuo - 20},-86 A 120,120 0 0 1 -10,30`, grossura: 17 };
  }
}

interface Props {
  de: HexCoordinates;
  para: HexCoordinates;
  variante: VarianteDeCorte;
  /** Quem golpeia — o corte sai no esmalte dele. */
  playerId: string;
}

export const Corte: React.FC<Props> = ({ de, para, variante, playerId }) => {
  const origem = hexToPixel(de);
  const destino = hexToPixel(para);
  const dx = destino.x - origem.x;
  const dy = destino.y - origem.y;
  const distancia = Math.hypot(dx, dy) || 1;
  const angulo = (Math.atan2(dy, dx) * 180) / Math.PI;
  const espelhoY = Math.abs(angulo) > 90 ? -1 : 1;
  const { caminho, grossura } = tracoDe(variante, distancia);
  const esmalte = esmalteDe(playerId);

  return (
    <g
      transform={`translate(${destino.x}, ${destino.y}) rotate(${angulo}) scale(1, ${espelhoY})`}
      className="pointer-events-none"
      data-efeito="corte"
      data-variante={variante}
    >
      <motion.path
        d={caminho}
        fill="none"
        stroke={esmalte.claro}
        strokeWidth={grossura}
        strokeLinecap="round"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: [0, 1, 1, 0] }}
        transition={{ duration: tempo(DURACAO.golpe), ease: SUAVIZACAO.golpe, times: [0, 0.2, 0.75, 1] }}
      />
    </g>
  );
};
