import React from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { LATAO, ANGULOS, pontosHexagono } from '../art/tokens';
import { GIRO_DO_TABULEIRO } from '../board/HexUtils';

/**
 * A CONJURAÇÃO: cinco maneiras de um feitiço acontecer numa casa.
 *
 * Catorze arquivos de feitiço viraram cinco VARIANTES, porque a diferença
 * entre eles nunca foi o efeito — era a DIREÇÃO de onde a coisa vem, e isso
 * é o que o jogador precisa ler:
 *
 *   queda  — cai do alto (Meteoro, Cataclismo do Alquimista);
 *   raio   — desce num risco só (Cadeia de Relâmpagos);
 *   broto  — sobe do chão (Raízes, Muralha de Gelo);
 *   bencao — floresce na própria peça (Aura Rúnica, Bênção, Fúria, Névoa);
 *   elo    — liga duas casas (Transfusão Sombria).
 *
 * Tudo em LATÃO: é o único metal e o único brilho do jogo (`tokens.ts`), e
 * feitiço é justamente o momento em que o brilho se justifica. Laranja de
 * explosão, ciano de gelo e verde de cura eram cinco paletas extras rodando
 * dentro de uma arte que tem duas tintas.
 */
export type VarianteDeConjuracao = 'queda' | 'raio' | 'broto' | 'bencao' | 'elo';

const RAIO_CASA = HEX_SIZE * 0.52;

/** O risco do relâmpago, do alto da tela até a casa. */
const RISCO = `M 18,${-HEX_SIZE * 5} L -22,${-HEX_SIZE * 2.2} L 16,${-HEX_SIZE * 1.4} L -12,0`;

interface Props {
  variante: VarianteDeConjuracao;
  alvo: HexCoordinates;
  /** Só a variante `elo`: a casa de onde a linha parte. */
  origem?: HexCoordinates;
  /** Duração total da conjuração em ms (padrão: `DURACAO.feitico`). */
  duracaoMs?: number;
}

export const Conjuracao: React.FC<Props> = ({ variante, alvo, origem, duracaoMs = DURACAO.feitico }) => {
  const centro = hexToPixel(alvo);
  // O hexágono do efeito é o da CASA, não o da marca: ele é desenhado em
  // cima dela e tem que assentar.

  if (variante === 'elo') {
    const de = hexToPixel(origem ?? alvo);
    return (
      <g className="pointer-events-none" data-efeito="conjuracao" data-variante={variante}>
        <motion.line
          x1={de.x} y1={de.y} x2={centro.x} y2={centro.y}
          stroke={LATAO.base} strokeWidth={6} strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: [0, 1, 1, 0] }}
          transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro, times: [0, 0.2, 0.75, 1] }}
        />
        <motion.circle
          r={12} fill={LATAO.claro}
          initial={{ cx: de.x, cy: de.y, opacity: 0 }}
          animate={{ cx: [de.x, centro.x], cy: [de.y, centro.y], opacity: [0, 1, 0] }}
          transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.golpe }}
        />
      </g>
    );
  }

  return (
    <g transform={`translate(${centro.x}, ${centro.y})`} className="pointer-events-none" data-efeito="conjuracao" data-variante={variante}>
      {variante === 'queda' && (
        <>
          {/* O corpo que cai: hexágono, como tudo aqui. */}
          <motion.polygon
            points={pontosHexagono(RAIO_CASA * 0.42, GIRO_DO_TABULEIRO)}
            fill={LATAO.base}
            initial={{ y: -HEX_SIZE * 6, scale: 1.6, opacity: 0 }}
            animate={{ y: 0, scale: 0.8, opacity: [0, 1, 1, 0] }}
            transition={{ duration: tempo(duracaoMs * 0.55), ease: SUAVIZACAO.queda }}
          />
          {/* A onda do impacto, já no chão. */}
          <motion.polygon
            points={pontosHexagono(RAIO_CASA, GIRO_DO_TABULEIRO)}
            fill="none" stroke={LATAO.claro} strokeWidth={HEX_SIZE * 0.06}
            initial={{ scale: 0.2, opacity: 0 }}
            animate={{ scale: [0.2, 0.2, 1.5], opacity: [0, 1, 0] }}
            transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro, times: [0, 0.5, 1] }}
          />
        </>
      )}

      {variante === 'raio' && (
        // O raio desce do topo até a peça nos primeiros 35% (onde dispara o
        // impacto visual na peça) e estala no contato antes de apagar.
        <motion.path
          d={RISCO} fill="none" stroke={LATAO.claro} strokeWidth={9}
          strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: [0, 1, 1, 1, 1], opacity: [0, 1, 0.25, 1, 0] }}
          transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.queda, times: [0, 0.35, 0.5, 0.65, 1] }}
        />
      )}

      {variante === 'broto' && (
        <g>
          {ANGULOS.map((grau) => (
            <motion.rect
              key={grau}
              x={-6} y={-RAIO_CASA} width={12} height={RAIO_CASA}
              fill={LATAO.escuro}
              transform={`rotate(${grau})`}
              style={{ transformOrigin: '0px 0px' }}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{ scaleY: 1, opacity: [0, 1, 1, 0] }}
              transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro, times: [0, 0.3, 0.7, 1] }}
            />
          ))}
          <motion.polygon
            points={pontosHexagono(RAIO_CASA * 0.9, GIRO_DO_TABULEIRO)}
            fill="none" stroke={LATAO.base} strokeWidth={HEX_SIZE * 0.05}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: [0, 1, 0] }}
            transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro }}
          />
        </g>
      )}

      {variante === 'bencao' && (
        <g>
          <motion.polygon
            points={pontosHexagono(RAIO_CASA * 0.75, GIRO_DO_TABULEIRO)}
            fill="none" stroke={LATAO.claro} strokeWidth={HEX_SIZE * 0.05}
            initial={{ scale: 1.5, opacity: 0 }}
            animate={{ scale: 0.85, opacity: [0, 1, 0] }}
            transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro }}
          />
          {ANGULOS.map((grau) => (
            <motion.line
              key={grau}
              x1={0} y1={-RAIO_CASA * 0.8} x2={0} y2={-RAIO_CASA * 1.25}
              stroke={LATAO.base} strokeWidth={7} strokeLinecap="round"
              transform={`rotate(${grau})`}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0], scale: 1.1 }}
              transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.sopro }}
            />
          ))}
        </g>
      )}
    </g>
  );
};
