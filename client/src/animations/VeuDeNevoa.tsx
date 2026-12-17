import React from 'react';
import type { Unit } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { pontosHexagono } from '../art/tokens';
import { giroDa, orientacaoDoTabuleiro } from '../board/HexUtils';
import { varTema } from '../art/tema';

/**
 * O VÉU: a Névoa que torna a peça imune a ataque à distância.
 *
 * Não é efeito de evento, é ESTADO em curso — fica enquanto o buff durar.
 * Por isso não tem duração nem entra no orçamento da §9: é desenho parado.
 *
 * Mora aqui, e não no anel de marcadores da peça, porque é o único estado que
 * fala da CASA e não da peça: o que a névoa faz é esconder o que está dentro
 * dela. O marcador no anel continua existindo, como para qualquer buff.
 */
export const VeuDeNevoa: React.FC<{ unit: Unit }> = ({ unit }) => {
  const { x, y } = hexToPixel(unit.position);
  return (
    <g transform={`translate(${x}, ${y})`} className="pointer-events-none" aria-hidden data-efeito="nevoa">
      <polygon
        points={pontosHexagono(HEX_SIZE * 0.62, giroDa(orientacaoDoTabuleiro()))}
        fill={varTema('faceAlta')}
        opacity={0.5}
        style={{ filter: 'blur(10px)' }}
      />
    </g>
  );
};
