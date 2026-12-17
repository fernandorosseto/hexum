import React from 'react';
import { HEX_SIZE } from '../board/HexUtils';
import { ESMALTE, esmalteDe, LATAO, PEDRA, RAIO } from '../art/tokens';
import { MarcaAtaque, MarcaVida } from '../art/Marca';

interface Props {
  unit: {
    attack: number;
    hp: number;
    maxHp: number;
    playerId: string;
  };
  isAttackSpent: boolean;
}

export const UnitBadges: React.FC<Props> = ({ unit, isAttackSpent }) => {
  const hpPercent = Math.max(0, (unit.hp / unit.maxHp) * 100);

  // O ataque: latão quando ainda há golpe, pedra quando já foi gasto. Era
  // amarelo e cinza-ardósia escolhidos aqui dentro.
  const attackColor = !isAttackSpent ? LATAO.claro : PEDRA[400];
  // A VIDA mantém matiz, e é a única coisa do jogo que mantém: o número está
  // escrito ao lado, então a cor é redundante, não a informação. Em escala de
  // cinza o badge continua legível — que é a regra da 7.3.
  // O vermelho de "está morrendo" é o esmalte do p2, não uma cor nova: o jogo
  // tem duas tintas, e inventar uma terceira para a vida reabriria a conta de
  // cores que a 7.3 fechou.
  const hpColor = hpPercent > 60 ? PEDRA[50] : hpPercent > 30 ? LATAO.claro : ESMALTE.p2.claro;
  // O aro do badge diz de quem é a peça — e dizia em VERDE e ROXO, que eram o
  // par de cor de jogador antigo sobrevivendo num canto. Agora é o esmalte.
  const borderColor = esmalteDe(unit.playerId).claro;

  // Proporções dinâmicas com base no HEX_SIZE
  const rBase = HEX_SIZE * (70 / 90);
  const badgeY = rBase - 8;
  
  const width = HEX_SIZE * (120 / 90);
  const height = HEX_SIZE * (38 / 90);
  const rx = RAIO.minimo;
  const strokeWidth = HEX_SIZE * (3 / 90);
  const fontSize = HEX_SIZE * (22 / 90);

  const marca = HEX_SIZE * (20 / 90);
  const textXOffset = HEX_SIZE * (30 / 90);
  const textYOffset = HEX_SIZE * (9 / 90);
  const separatorYOffset = HEX_SIZE * (7 / 90);

  return (
    <g transform={`translate(0, ${badgeY})`} className="pointer-events-none" style={{ zIndex: 10 }}>
      <rect 
        x={-width / 2} 
        y={-height / 2} 
        width={width} 
        height={height} 
        rx={rx} 
        fill={PEDRA[900]}
        stroke={borderColor}
        strokeWidth={strokeWidth}
      />
      {/* As marcas são DESENHO, não emoji: ⚔ caía para um contorno fino em
          quase toda fonte de sistema e, ao lado do número, lia como um "x"
          solto. Ver `art/Marca.tsx`. */}
      <g transform={`translate(${-textXOffset - marca * 0.95}, ${-marca / 2})`} style={{ color: attackColor }}>
        <MarcaAtaque size={marca} />
      </g>
      <text x={-textXOffset + marca * 0.5} y={textYOffset} fontSize={fontSize} fontWeight="900" textAnchor="middle" fill={attackColor}>
        {unit.attack}
      </text>
      <text x="0" y={separatorYOffset} fontSize={fontSize} textAnchor="middle" fill={PEDRA[400]}>|</text>
      <g transform={`translate(${textXOffset - marca * 0.95}, ${-marca / 2})`} style={{ color: hpColor }}>
        <MarcaVida size={marca} />
      </g>
      <text x={textXOffset + marca * 0.5} y={textYOffset} fontSize={fontSize} fontWeight="900" textAnchor="middle" fill={hpColor}>
        {unit.hp}
      </text>
    </g>
  );
};
