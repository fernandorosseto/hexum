import React, { useId } from 'react';
import { motion } from 'framer-motion';
import { getHexNeighbors, isInsideBoard, type HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { ESMALTE, LATAO, PEDRA } from '../art/tokens';
import { METEORO_QUEDA_F, atrasoInicioVizinhoMeteoro } from '../art/efeitoMap';

/**
 * CHUVA DE METEOROS (modelo clássico pré-7.7 adaptado aos tokens e ao orçamento).
 *
 * Despeja 4 meteoros escalonados no epicentro + 1 em cada hexágono vizinho
 * dentro do tabuleiro, caindo em diagonal íngreme com cauda dupla, núcleo
 * vulcânico, domo de explosão, anel de choque e 4 estilhaços por queda.
 *
 * Diferenças em relação ao legado original para conviver limpo com o código novo:
 * - Zero `#hex` literais: usa `LATAO`, `ESMALTE.p2` e `PEDRA[50]`;
 * - IDs de gradiente e filtro via `useId()` (sem colisão no SVG);
 * - Todos os atrasos e durações passam por `tempo(duracaoMs * ...)`, então
 *   obedecem `?lento=N`, `ANIMACOES_LIGADAS` e `prefers-reduced-motion`.
 */
interface Props {
  epicentro: HexCoordinates;
  duracaoMs?: number;
}

const OFFSETS_EPICENTRO = [
  { dx: 12, dy: 8 },
  { dx: -10, dy: -18 },
  { dx: -18, dy: 6 },
  { dx: 8, dy: -12 },
] as const;

export const ChuvaDeMeteoros: React.FC<Props> = ({ epicentro, duracaoMs = DURACAO.feitico * 1.5 }) => {
  const uid = useId();
  const trilhaId = `meteoro-trilha-${uid}`;
  const explosaoId = `meteoro-explosao-${uid}`;
  const brilhoId = `meteoro-brilho-${uid}`;

  const centroPx = hexToPixel(epicentro);
  const vizinhos = getHexNeighbors(epicentro).filter(isInsideBoard);

  const meteoros = [
    ...OFFSETS_EPICENTRO.map((off, i) => ({
      alvo: { x: centroPx.x + off.dx, y: centroPx.y + off.dy },
      atrasoF: i * 0.06,
      noEpicentro: true,
    })),
    ...vizinhos.map((v, i) => ({
      alvo: hexToPixel(v),
      atrasoF: atrasoInicioVizinhoMeteoro(i),
      noEpicentro: false,
    })),
  ];

  // Queda compartilhada com `efeitoMap.ts` para o dano visual de cada casa
  // disparar no milissegundo exato em que o meteoro dela toca o solo.
  const quedaF = METEORO_QUEDA_F;

  return (
    <g
      className="pointer-events-none"
      data-efeito="conjuracao"
      data-variante="meteoro"
      data-casa={`${epicentro.q},${epicentro.r}`}
    >
      <defs>
        <linearGradient id={trilhaId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={LATAO.claro} stopOpacity={0} />
          <stop offset="100%" stopColor={ESMALTE.p2.claro} stopOpacity={1} />
        </linearGradient>
        <radialGradient id={explosaoId}>
          <stop offset="0%" stopColor={PEDRA[50]} stopOpacity={0.95} />
          <stop offset="35%" stopColor={LATAO.claro} stopOpacity={0.9} />
          <stop offset="70%" stopColor={ESMALTE.p2.claro} stopOpacity={0.65} />
          <stop offset="100%" stopColor={ESMALTE.p2.base} stopOpacity={0} />
        </radialGradient>
        <filter id={brilhoId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {meteoros.map((m, idx) => {
        const escala = m.noEpicentro ? 1.5 : 1.1;
        const atrasoImpacto = tempo(duracaoMs * (m.atrasoF + quedaF));

        return (
          <g key={`meteoro-${idx}`} data-meteoro={m.noEpicentro ? 'epicentro' : 'vizinho'}>
            {/* 1. Trajetória de queda em diagonal íngreme */}
            <motion.g
              initial={{ x: m.alvo.x - 165, y: m.alvo.y - 330, opacity: 0 }}
              animate={{ x: m.alvo.x, y: m.alvo.y, opacity: [0, 1, 1, 0] }}
              transition={{
                duration: tempo(duracaoMs * quedaF),
                delay: tempo(duracaoMs * m.atrasoF),
                ease: SUAVIZACAO.queda,
                times: [0, 0.12, 0.9, 1],
              }}
            >
              {/* Cauda externa flamejante */}
              <line
                x1={-22} y1={-44} x2={0} y2={0}
                stroke={`url(#${trilhaId})`}
                strokeWidth={11 * escala}
                strokeLinecap="round"
                style={{ filter: `url(#${brilhoId})` }}
              />
              {/* Cauda interna incandescente */}
              <line
                x1={-14} y1={-28} x2={0} y2={0}
                stroke={LATAO.claro}
                strokeWidth={4.5 * escala}
                strokeLinecap="round"
              />
              {/* Núcleo vulcânico */}
              <circle
                r={8.5 * escala}
                fill={ESMALTE.p2.base}
                stroke={ESMALTE.p2.claro}
                strokeWidth={1.6}
              />
              {/* Coração incandescente */}
              <circle r={4.2 * escala} fill={PEDRA[50]} />
            </motion.g>

            {/* 2. Detonação de impacto no chão — grupo fica invisível (opacity 0)
                até o instante exato em que ESTE meteoro toca o solo, evitando que
                o primeiro quadro de keyframes apareça antes da queda. */}
            <g transform={`translate(${m.alvo.x}, ${m.alvo.y})`}>
              <motion.g
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: atrasoImpacto, duration: 0 }}
              >
                {/* Domo de fogo expansivo */}
                <motion.circle
                  r={m.noEpicentro ? HEX_SIZE * 1.15 : HEX_SIZE * 0.8}
                  fill={`url(#${explosaoId})`}
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 0.35, 1.35, 0], opacity: [0, 0.9, 1, 0] }}
                  transition={{
                    delay: atrasoImpacto,
                    duration: tempo(duracaoMs * 0.36),
                    ease: SUAVIZACAO.sopro,
                    times: [0, 0.15, 0.5, 1],
                  }}
                />

                {/* Anel de onda de choque */}
                <motion.circle
                  r={m.noEpicentro ? HEX_SIZE * 0.65 : HEX_SIZE * 0.46}
                  fill="none"
                  stroke={ESMALTE.p2.claro}
                  strokeWidth={3.5}
                  style={{ filter: `url(#${brilhoId})` }}
                  initial={{ scale: 0.2, opacity: 0 }}
                  animate={{ scale: [0.2, 1.85], opacity: [0, 0.85, 0] }}
                  transition={{
                    delay: atrasoImpacto,
                    duration: tempo(duracaoMs * 0.34),
                    ease: SUAVIZACAO.sopro,
                    times: [0, 0.15, 1],
                  }}
                />

                {/* 3. Quatro estilhaços incandescentes nas diagonais */}
                <motion.circle
                  cx={0} cy={0} r={m.noEpicentro ? 3.2 : 2.2}
                  fill={LATAO.claro}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: -30, y: -26, opacity: [0, 1, 0] }}
                  transition={{ delay: atrasoImpacto, duration: tempo(duracaoMs * 0.32), ease: SUAVIZACAO.sopro, times: [0, 0.12, 1] }}
                />
                <motion.circle
                  cx={0} cy={0} r={m.noEpicentro ? 2.6 : 1.9}
                  fill={PEDRA[50]}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: 28, y: -24, opacity: [0, 1, 0] }}
                  transition={{ delay: atrasoImpacto, duration: tempo(duracaoMs * 0.28), ease: SUAVIZACAO.sopro, times: [0, 0.12, 1] }}
                />
                <motion.circle
                  cx={0} cy={0} r={m.noEpicentro ? 3.4 : 2.3}
                  fill={ESMALTE.p2.claro}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: -24, y: 26, opacity: [0, 1, 0] }}
                  transition={{ delay: atrasoImpacto, duration: tempo(duracaoMs * 0.34), ease: SUAVIZACAO.sopro, times: [0, 0.12, 1] }}
                />
                <motion.circle
                  cx={0} cy={0} r={m.noEpicentro ? 2.4 : 1.7}
                  fill={LATAO.base}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: 30, y: 24, opacity: [0, 1, 0] }}
                  transition={{ delay: atrasoImpacto, duration: tempo(duracaoMs * 0.3), ease: SUAVIZACAO.sopro, times: [0, 0.12, 1] }}
                />
              </motion.g>
            </g>
          </g>
        );
      })}
    </g>
  );
};
