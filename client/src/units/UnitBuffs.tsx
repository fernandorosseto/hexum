import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BuffGlyph } from '../art/BuffGlyph';
import { LATAO, PEDRA } from '../art/tokens';
import type { Buff } from 'shared';
import { HEX_SIZE } from '../board/HexUtils';

interface Props {
  buffs: Buff[];
  totalCount?: number;
  startIndex?: number;
}

export const UnitBuffs: React.FC<Props> = ({ buffs, totalCount = buffs.length, startIndex = 0 }) => {
  if (buffs.length === 0) return null;

  // Proporções dinâmicas com base no HEX_SIZE
  const rBase = HEX_SIZE * (70 / 90);
  const strokeWidth = HEX_SIZE * (1.5 / 90);
  const buffR = HEX_SIZE * (14 / 90);

  return (
    <g className="pointer-events-none" style={{ zIndex: 30 }}>
      <AnimatePresence>
        {buffs.map((buff, idx) => {
          // Latão: o único metal do jogo. Era um bronze inventado aqui.
          const borderCol = LATAO.base;

          // Index global para distribuição circular ao longo da borda
          const globalIdx = startIndex + idx;
          const angleDegrees = 45 - ((totalCount - 1) / 2 - globalIdx) * 26;
          const angleRad = (angleDegrees * Math.PI) / 180;
          
          const targetX = rBase * Math.cos(angleRad);
          const targetY = -rBase * Math.sin(angleRad);

          return (
            <g key={`${buff.type}-${idx}`} transform={`translate(${targetX}, ${targetY})`}>
              <motion.g
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
              >
                {/* Círculo base com borda colorida bronze padrão */}
                <circle 
                  cx="0" cy="0" 
                  r={buffR} 
                  fill={PEDRA[900]}
                  fillOpacity={0.95}
                  stroke={borderCol}
                  strokeWidth={strokeWidth * 1.6}
                />
                
                {/* Ícone vetorial premium posicionado e centralizado */}
                {/*
                  O GLIFO do estado. Até a 7.3 todos os onze desenhavam a
                  letra "b", e quem dizia qual era o estado era a cor da aura
                  no tile — por isso tirar a aura exigiu desenhar os onze.
                  Pinta por `currentColor`, como todo glifo do jogo.
                */}
                <g transform={`translate(${-buffR * 0.62}, ${-buffR * 0.62})`} color={LATAO.claro}>
                  <BuffGlyph buff={buff.type} size={buffR * 1.24} />
                </g>
              </motion.g>
            </g>
          );
        })}
      </AnimatePresence>
    </g>
  );
};
