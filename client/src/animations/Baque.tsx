import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE, GIRO_DO_TABULEIRO } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { pontosHexagono } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * O BAQUE: o anel de impacto na casa atingida.
 *
 * O que informa que o estado final não informa — a pergunta do orçamento
 * (`Design_Visual.md` §9): ONDE o golpe caiu. Com dois ou três ataques no
 * mesmo turno da IA, o número de vida muda em três peças diferentes e, sem
 * isto, não há como saber qual mudou agora.
 *
 * É HEXÁGONO, não círculo: a forma do jogo. E usa `varTema('destaque')`
 * (latão escuro sobre o tabuleiro claro, latão claro sobre o escuro — a mesma
 * regra de contraste da seleção), nascendo já colado na borda da medalha
 * (`0.78 * HEX_SIZE`) para não cair por cima do glifo nem sumir sobre o chão
 * claro.
 */
export const Baque: React.FC<{ alvo: HexCoordinates }> = ({ alvo }) => {
  const { x, y } = hexToPixel(alvo);
  const raio = HEX_SIZE * 0.78;

  return (
    <motion.g transform={`translate(${x}, ${y})`} className="pointer-events-none" data-efeito="baque" data-casa={`${alvo.q},${alvo.r}`}>
      <motion.polygon
        points={pontosHexagono(raio, GIRO_DO_TABULEIRO)}
        fill="none"
        stroke={varTema('destaque')}
        strokeWidth={HEX_SIZE * 0.09}
        initial={{ scale: 0.96, opacity: 1 }}
        animate={{ scale: 1.48, opacity: [1, 0.85, 0] }}
        transition={{ duration: tempo(DURACAO.impacto), ease: SUAVIZACAO.sopro, times: [0, 0.45, 1] }}
      />
    </motion.g>
  );
};
