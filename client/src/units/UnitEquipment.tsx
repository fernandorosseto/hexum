import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CardGlyph } from '../art/CardGlyph';
import { LATAO, PEDRA } from '../art/tokens';
import { HEX_SIZE } from '../board/HexUtils';

interface Props {
  artifacts: string[];
  totalCount?: number;
  startIndex?: number;
}

export const UnitEquipment: React.FC<Props> = ({ artifacts, totalCount = artifacts.length, startIndex = 0 }) => {
  if (!artifacts || artifacts.length === 0) return null;

  // Proporções dinâmicas com base no HEX_SIZE
  const rBase = HEX_SIZE * (70 / 90);
  const strokeWidth = HEX_SIZE * (1 / 90);
  
  const rectSize = HEX_SIZE * (22 / 90);
  const iconSize = HEX_SIZE * (18 / 90);

  return (
    <g className="pointer-events-none" style={{ zIndex: 30 }}>
      <AnimatePresence>
        {artifacts.map((artId, idx) => {
          // Index global para distribuição circular ao longo da borda
          const globalIdx = startIndex + idx;
          const angleDegrees = 45 - ((totalCount - 1) / 2 - globalIdx) * 26;
          const angleRad = (angleDegrees * Math.PI) / 180;
          
          const targetX = rBase * Math.cos(angleRad);
          const targetY = -rBase * Math.sin(angleRad);

          return (
            <g key={`${artId}-${idx}`} transform={`translate(${targetX}, ${targetY})`}>
              <motion.g
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
              >
                <rect 
                  x={-rectSize / 2} 
                  y={-rectSize / 2} 
                  width={rectSize} 
                  height={rectSize} 
                  rx={HEX_SIZE * (3 / 90)} 
                  fill={PEDRA[900]}
                  fillOpacity={0.95}
                  stroke={LATAO.base}
                  strokeWidth={strokeWidth} 
                />
                <svg 
                  x={-iconSize / 2} 
                  y={-iconSize / 2} 
                  width={iconSize} 
                  height={iconSize} 
                  overflow="visible"
                >
                  {/* O MESMO glifo que a carta do artefato mostra na mão: o
                      anel da peça passou a dizer QUAL artefato está equipado,
                      e não só que há um. Era a letra "a" para os dez. */}
                  <g style={{ color: LATAO.claro }}>
                    <CardGlyph cardId={artId} size={iconSize} />
                  </g>
                </svg>
              </motion.g>
            </g>
          );
        })}
      </AnimatePresence>
    </g>
  );
};
