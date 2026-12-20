import React, { useId } from 'react';
import { motion } from 'framer-motion';
import type { HexCoordinates } from 'shared';
import { hexToPixel, HEX_SIZE, GIRO_DO_TABULEIRO } from '../board/HexUtils';
import { DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { ESMALTE, LATAO, PEDRA, ANGULOS, pontosHexagono } from '../art/tokens';
import { ChuvaDeMeteoros } from './ChuvaDeMeteoros';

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
export type VarianteDeConjuracao = 'queda' | 'meteoro' | 'raio' | 'broto' | 'bencao' | 'elo';

const RAIO_CASA = HEX_SIZE * 0.52;

/** Traçado principal do relâmpago clássico (cai do alto até o centro da peça). */
const RAIO_PRINCIPAL = '0,-400 -8,-330 18,-270 -18,-200 10,-140 -28,-70 0,0';

interface Props {
  variante: VarianteDeConjuracao;
  alvo: HexCoordinates;
  /** Só a variante `elo`: a casa de onde a linha parte. */
  origem?: HexCoordinates;
  /** Duração total da conjuração em ms (padrão: `DURACAO.feitico`). */
  duracaoMs?: number;
}

export const Conjuracao: React.FC<Props> = ({ variante, alvo, origem, duracaoMs = DURACAO.feitico }) => {
  // ID único por instância: a Cadeia de Relâmpagos pode desenhar dois raios ao
  // mesmo tempo no mesmo SVG sem colidir o `<filter>` do brilho.
  const brilhoRaioId = useId();
  const centro = hexToPixel(alvo);
  // O hexágono do efeito é o da CASA, não o da marca: ele é desenhado em
  // cima dela e tem que assentar.

  if (variante === 'meteoro') {
    return <ChuvaDeMeteoros epicentro={alvo} duracaoMs={duracaoMs} />;
  }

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
        // Modelo clássico da Cadeia de Relâmpagos (pré-7.7) adaptado aos tokens
        // oficiais (`ESMALTE.p1` + `PEDRA[50]`), `useId()` e `tempo(duracaoMs)`:
        // o tronco desce nos primeiros 35% (onde dispara o impacto na peça) e
        // libera ramos, halos e faíscas sincronizados com `?lento=N`.
        <motion.g
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.2, 0.95, 0] }}
          transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.golpe, times: [0, 0.16, 0.32, 0.46, 1] }}
        >
          <defs>
            <filter id={brilhoRaioId} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* 1. Brilho externo azul elétrico */}
          <motion.polyline
            points={RAIO_PRINCIPAL}
            fill="none"
            stroke={ESMALTE.p1.base}
            strokeWidth={14}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: `url(#${brilhoRaioId})` }}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1, 1, 1], opacity: [0, 0.72, 0.25, 0.65, 0] }}
            transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.queda, times: [0, 0.35, 0.5, 0.65, 1] }}
          />

          {/* 2. Núcleo branco de alta intensidade */}
          <motion.polyline
            points={RAIO_PRINCIPAL}
            fill="none"
            stroke={PEDRA[50]}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: [0, 1, 1, 1, 1], opacity: [0, 1, 0.7, 1, 0] }}
            transition={{ duration: tempo(duracaoMs), ease: SUAVIZACAO.queda, times: [0, 0.36, 0.5, 0.68, 1] }}
          />

          {/* 3. Ramificações elétricas secundárias */}
          <motion.polyline
            points="18,-270 38,-240 28,-210 45,-185"
            fill="none"
            stroke={ESMALTE.p1.claro}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: `url(#${brilhoRaioId})` }}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 0.85, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.12), duration: tempo(duracaoMs * 0.36) }}
          />
          <motion.polyline
            points="-18,-200 -40,-170 -30,-140 -48,-115"
            fill="none"
            stroke={ESMALTE.p1.claro}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ filter: `url(#${brilhoRaioId})` }}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 0.85, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.16), duration: tempo(duracaoMs * 0.36) }}
          />
          <motion.polyline
            points="-28,-70 -48,-45 -38,-20"
            fill="none"
            stroke={ESMALTE.p1.claro}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [0, 0.75, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.2), duration: tempo(duracaoMs * 0.3) }}
          />

          {/* 4. Halos de impacto no chão (abrem no contato, 33% da duração) */}
          <motion.circle
            cx={0} cy={0} r={30}
            fill="none"
            stroke={ESMALTE.p1.claro}
            strokeWidth={4}
            style={{ filter: `url(#${brilhoRaioId})` }}
            initial={{ scale: 0.1, opacity: 0 }}
            animate={{ scale: [0.1, 1.6], opacity: [0.95, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.33), duration: tempo(duracaoMs * 0.58), ease: SUAVIZACAO.sopro }}
          />
          <motion.circle
            cx={0} cy={0} r={18}
            fill="none"
            stroke={PEDRA[50]}
            strokeWidth={2}
            initial={{ scale: 0.1, opacity: 0 }}
            animate={{ scale: [0.1, 1.3], opacity: [1, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.33), duration: tempo(duracaoMs * 0.48), ease: SUAVIZACAO.sopro }}
          />

          {/* 5. Faíscas de impacto */}
          <motion.line
            x1={0} y1={0} x2={-30} y2={-25}
            stroke={ESMALTE.p1.claro} strokeWidth={2.5} strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [1, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.34), duration: tempo(duracaoMs * 0.42) }}
          />
          <motion.line
            x1={0} y1={0} x2={30} y2={-25}
            stroke={PEDRA[50]} strokeWidth={2.5} strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [1, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.33), duration: tempo(duracaoMs * 0.45) }}
          />
          <motion.line
            x1={0} y1={0} x2={0} y2={-45}
            stroke={ESMALTE.p1.claro} strokeWidth={3} strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: [1, 0] }}
            transition={{ delay: tempo(duracaoMs * 0.35), duration: tempo(duracaoMs * 0.38) }}
          />
        </motion.g>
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
