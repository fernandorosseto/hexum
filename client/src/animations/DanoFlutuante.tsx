import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { ANIMACOES_LIGADAS, DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { LATAO, PEDRA, TIPO } from '../art/tokens';

/**
 * DANO FLUTUANTE (`-3`): informa o valor exato do golpe no próprio tabuleiro,
 * sem obrigar o jogador a desviar o olho para o log lateral.
 *
 * Usa `Inter` (nunca Cinzel — `Design_Visual.md` §6-A proíbe display em
 * números) em `LATAO.claro` com contorno espesso em `PEDRA[900]`, garantindo
 * leitura nítida sobre o tabuleiro claro e sobre o tema escuro sem usar o
 * vermelho do p2.
 */
export const DanoFlutuante: React.FC<{ alvo: HexCoordinates; dano: number }> = ({ alvo, dano }) => {
  if (!ANIMACOES_LIGADAS || dano <= 0) return null;

  const { x, y } = hexToPixel(alvo);
  const inicioY = y - HEX_SIZE * 0.72;
  const subida = HEX_SIZE * 0.48;

  return (
    <motion.g
      className="pointer-events-none"
      data-efeito="dano-flutuante"
      data-casa={`${alvo.q},${alvo.r}`}
      initial={{ x, y: inicioY, scale: 0.72, opacity: 0 }}
      animate={{
        x,
        y: [inicioY, inicioY - subida * 0.65, inicioY - subida],
        scale: [0.72, 1.15, 1],
        opacity: [0, 1, 1, 0],
      }}
      transition={{
        duration: tempo(DURACAO.morte),
        ease: SUAVIZACAO.sopro,
        times: [0, 0.18, 0.72, 1],
      }}
    >
      <text
        x="0"
        y="0"
        textAnchor="middle"
        fontFamily={TIPO.familia.texto}
        fontSize={HEX_SIZE * 0.42}
        fontWeight={TIPO.peso.display}
        fill={LATAO.claro}
        stroke={PEDRA[900]}
        strokeWidth={HEX_SIZE * 0.095}
        strokeLinejoin="round"
        paintOrder="stroke"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        -{dano}
      </text>
    </motion.g>
  );
};
