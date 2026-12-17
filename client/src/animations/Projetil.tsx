import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { esmalteDe } from '../art/tokens';

/**
 * O PROJÉTIL: a flecha, e o ARCO dela.
 *
 * A curva não é enfeite — é REGRA desenhada. A flecha do Arqueiro passa por
 * cima de tropa de propósito (CLAUDE.md §4: `blockers: 'estruturas'`, só a
 * Muralha detém), e foi exatamente essa regra que o dono do projeto reportou
 * como quebrada depois de ver um tiro recusado. Um tiro que sai em linha reta
 * na tela e atravessa uma peça parece bug; em arco, parece a regra.
 *
 * Três quadros de posição (saída, ápice, chegada) bastam a 120ms — o olho não
 * lê mais que isso, e Bézier por `useMotionValue` custava um `useEffect` e um
 * assinante de motion value por tiro.
 */
export const Projetil: React.FC<{ de: HexCoordinates; para: HexCoordinates; playerId: string }> = ({
  de, para, playerId,
}) => {
  const origem = hexToPixel(de);
  const destino = hexToPixel(para);
  const meioX = (origem.x + destino.x) / 2;
  const meioY = (origem.y + destino.y) / 2;
  const distancia = Math.hypot(destino.x - origem.x, destino.y - origem.y);
  const altura = Math.min(HEX_SIZE * 1.1, Math.max(HEX_SIZE * 0.4, distancia * 0.3));
  const angulo = (Math.atan2(destino.y - origem.y, destino.x - origem.x) * 180) / Math.PI;
  const esmalte = esmalteDe(playerId);

  return (
    <motion.g
      className="pointer-events-none"
      data-efeito="projetil"
      initial={{ x: origem.x, y: origem.y, opacity: 0 }}
      animate={{
        x: [origem.x, meioX, destino.x],
        y: [origem.y, meioY - altura, destino.y],
        opacity: [0, 1, 1],
      }}
      transition={{ duration: tempo(DURACAO.golpe), ease: SUAVIZACAO.golpe }}
    >
      <g transform={`rotate(${angulo})`}>
        {/* A haste e a ponta: uma flecha lê como flecha pela ponta, não pelo brilho. */}
        {/* Tamanho medido em quadro congelado: com haste de 0,3 de casa e ponta
            de 7px a flecha some no tabuleiro inteiro — lia como poeira, não
            como flecha. A flecha tem que ler no ÁPICE do arco, que é o ponto
            mais longe dos dois olhos que a seguem. */}
        <line x1={-HEX_SIZE * 0.55} y1="0" x2="0" y2="0" stroke={esmalte.escuro} strokeWidth="8" strokeLinecap="round" />
        <polygon points={`0,0 ${-HEX_SIZE * 0.17},-12 ${-HEX_SIZE * 0.17},12`} fill={esmalte.claro} />
      </g>
    </motion.g>
  );
};
