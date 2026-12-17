import React from 'react';
import { motion } from 'framer-motion';
import type { Unit } from 'shared';
import { HEX_SIZE } from '../board/HexUtils';
import { EstruturaGlyph } from '../art/UnitGlyph';
import { entradaDePeca } from '../art/motion';
import { esmalteDe, PEDRA, sombraDePeca } from '../art/tokens';
import { temaAtual } from '../art/tema';

interface Props {
  unit: Unit;
  isSelected?: boolean;
  animClass?: string;
}

export const StructureSprite: React.FC<Props> = ({ unit, isSelected, animClass }) => {
  
  // Tamanho proporcional baseado no HEX_SIZE do mapa
  const size = HEX_SIZE * 2.2;
  const x = -size / 2;
  // Shift ligeiramente para cima para dar o efeito 3D de elevação a partir da base do hexágono
  const y = -size * 0.58; 

  const esmalte = esmalteDe(unit.playerId);

  // Mesma regra do `UnitSprite`: só a SELEÇÃO acende, e acende em latão. O
  // clarão verde/vermelho de "é alvo" saiu — quem diz isso é a mira no tile
  // (`art/sinal.ts`), na cor do dono do alvo.
  const filterGlow = isSelected
    ? `${sombraDePeca()} drop-shadow(0px 0px 18px ${temaAtual().destaque}99)`
    : sombraDePeca();

  return (
    <motion.g 
      {...entradaDePeca}
      data-unit-id={unit.id}
      className={`pointer-events-none ${animClass || ''}`}
      style={{ filter: filterGlow }}
    >
      {/* Sombra de projeção suave no chão do tabuleiro */}
      <ellipse 
        cx="0" 
        cy={HEX_SIZE * 0.25} 
        rx={HEX_SIZE * 0.7} 
        ry={HEX_SIZE * 0.35} 
        fill={PEDRA[900]}
        fillOpacity={0.45}
        filter="blur(8px)" 
      />

      {/*
        A Muralha era um PNG de 6,4 MB — sozinho, um terço do `dist/`. Virou
        glifo vetorial, recolorido pelo esmalte do dono. Ver `Design_Visual.md`.
      */}
      <g transform={`translate(${x}, ${y})`} color={esmalte.claro}>
        <EstruturaGlyph size={size} />
      </g>

      {/* HP da Muralha (Grande, posicionado de forma legível no rodapé da estrutura) */}
      <text 
        x="0" 
        y={HEX_SIZE * 0.45} 
        fontSize={HEX_SIZE * 0.23} 
        fontWeight="900" 
        textAnchor="middle" 
        fill={PEDRA[50]}
      >
        ♥ {unit.hp}
      </text>
    </motion.g>
  );
};
