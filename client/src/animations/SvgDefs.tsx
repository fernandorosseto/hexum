import React from 'react';
import { ESMALTE, PEDRA } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * Definições SVG compartilhadas (gradientes, filtros).
 * Extraído do HexMap.tsx para reutilização e legibilidade.
 *
 * As medalhas de jogador (`unit-p1-bg` / `unit-p2-bg`) saem dos TOKENS. Antes
 * eram ciano-600 e rosa-600 cravados aqui, enquanto o `--p1-hex` do CSS dizia
 * verde e roxo: o jogo identificava dono por dois pares de cor ao mesmo tempo.
 * Ver `Design_Visual.md` §5.
 */
export const SvgDefs: React.FC = () => (
  <defs>
    {/*
      A SUPERFÍCIE DO TABULEIRO.

      UMA fonte de luz, do alto à esquerda — por isso o gradiente do tile vai
      do claro no canto superior esquerdo ao escuro no inferior direito, e é a
      MESMA direção da sombra da peça (`ELEVACAO.peca`). É a consistência da
      luz que lê como "polido"; não é brilho.

      A faixa é ESTREITA de propósito (~10% de variação de valor no tabuleiro
      inteiro): tile com textura forte compete com a peça e perde.
    */}
    <linearGradient id="tile-face" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor={varTema('faceAlta')} />
      <stop offset="100%" stopColor={varTema('faceBaixa')} />
    </linearGradient>
    <linearGradient id="tile-face-hover" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor={varTema('faceAlta')} />
      <stop offset="100%" stopColor={varTema('faceAlta')} />
    </linearGradient>
    {/*
      A sombra do tabuleiro inteiro: é ela que o deixa APOIADO no fundo em vez
      de flutuando. Desenhada sobre a silhueta real das 37 casas (ver
      `HexGrid`), deslocada para baixo e para a direita — a mesma luz do alto à
      esquerda do gradiente acima.
    */}
    <filter id="tabuleiro-sombra" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="12" />
    </filter>
    <linearGradient id="blood-gradient" x1="0%" y1="0%" x2="100%" y2="0%" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stopColor="#7f1d1d" stopOpacity="0.7" />
      <stop offset="50%" stopColor="#ef4444" stopOpacity="1.0" />
      <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.7" />
      <animateTransform attributeName="gradientTransform" type="translate" from="-1 0" to="1 0" dur="1.5s" repeatCount="indefinite" />
    </linearGradient>
    <radialGradient id="blood-glow">
      <stop offset="0%" stopColor="rgba(239, 68, 68, 0.6)" />
      <stop offset="100%" stopColor="rgba(239, 68, 68, 0)" />
    </radialGradient>
    <radialGradient id="mist-radial">
      <stop offset="0%" stopColor="rgba(255, 255, 255, 0.7)" />
      <stop offset="50%" stopColor="rgba(220, 220, 255, 0.4)" />
      <stop offset="100%" stopColor="rgba(200, 200, 255, 0)" />
    </radialGradient>
    <radialGradient id="shield-radial">
      <stop offset="0%" stopColor="rgba(255, 255, 255, 0.1)" />
      <stop offset="70%" stopColor="transparent" />
    </radialGradient>
    <linearGradient id="ice-wall-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#bae6fd" />
      <stop offset="50%" stopColor="#38bdf8" />
      <stop offset="100%" stopColor="#bae6fd" />
    </linearGradient>
    <linearGradient id="unit-p1-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor={ESMALTE.p1.base} />
      <stop offset="100%" stopColor={ESMALTE.p1.escuro} />
    </linearGradient>
    <linearGradient id="unit-p2-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor={ESMALTE.p2.base} />
      <stop offset="100%" stopColor={ESMALTE.p2.escuro} />
    </linearGradient>
    <linearGradient id="unit-exhausted-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor={PEDRA[600]} />
      <stop offset="100%" stopColor={PEDRA[900]} />
    </linearGradient>
    <linearGradient id="meteor-trail" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stopColor="transparent" />
      <stop offset="100%" stopColor="#f97316" />
    </linearGradient>
    <radialGradient id="explosion-glow">
      <stop offset="0%" stopColor="#facc15" />
      <stop offset="40%" stopColor="#f97316" />
      <stop offset="100%" stopColor="transparent" />
    </radialGradient>
    <filter id="mist-filter">
      <feTurbulence type="fractalNoise" baseFrequency="0.01" numOctaves="3" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="20" />
    </filter>
    <filter id="neon-glow-p1" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
    <filter id="neon-glow-p2" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3" result="blur" />
      <feComposite in="SourceGraphic" in2="blur" operator="over" />
    </filter>
  </defs>
);
