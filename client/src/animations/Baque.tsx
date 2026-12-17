import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { LATAO, pontosHexagono } from '../art/tokens';
import { giroDa, orientacaoDoTabuleiro } from '../board/HexUtils';

/**
 * O BAQUE: o anel de impacto na casa atingida.
 *
 * O que informa que o estado final não informa — a pergunta do orçamento
 * (`Design_Visual.md` §9): ONDE o golpe caiu. Com dois ou três ataques no
 * mesmo turno da IA, o número de vida muda em três peças diferentes e, sem
 * isto, não há como saber qual mudou agora.
 *
 * É HEXÁGONO, não círculo: a forma do jogo. E é LATÃO, não vermelho — dano em
 * vermelho seria a cor do p2 dizendo "perigo" (CLAUDE.md §4, "sinal é forma").
 */
export const Baque: React.FC<{ alvo: HexCoordinates }> = ({ alvo }) => {
  const { x, y } = hexToPixel(alvo);
  const raio = HEX_SIZE * 0.52;

  return (
    <motion.g transform={`translate(${x}, ${y})`} className="pointer-events-none" data-efeito="baque" data-casa={`${alvo.q},${alvo.r}`}>
      <motion.polygon
        points={pontosHexagono(raio, giroDa(orientacaoDoTabuleiro()))}
        fill="none"
        stroke={LATAO.claro}
        strokeWidth={HEX_SIZE * 0.09}
        // Medido no navegador, em quadro congelado (ver `Design_Visual.md` §9):
        // começando em 0,35 o anel nasce DENTRO da medalha da peça — o raio da
        // peça é maior que o do anel no primeiro terço da animação, e o impacto
        // simplesmente não aparecia. Nasce por fora dela e cresce.
        initial={{ scale: 0.95, opacity: 1 }}
        animate={{ scale: 1.9, opacity: 0 }}
        transition={{ duration: tempo(DURACAO.impacto), ease: SUAVIZACAO.sopro }}
      />
    </motion.g>
  );
};
