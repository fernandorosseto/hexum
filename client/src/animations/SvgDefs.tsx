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
 *
 * A 7.7 levou daqui nove definições MORTAS, que eram o resto das paletas que
 * os dezoito efeitos traziam: sangue (dois vermelhos animados), gelo (ciano),
 * rastro de meteoro e clarão de explosão (laranja e amarelo), névoa, o filtro
 * de turbulência e os dois `neon-glow`. Nenhuma tinha uso depois que a camada
 * de efeitos passou a desenhar em latão e esmalte.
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
    {/*
      O ESCUDO, que é estado em curso e por isso mora aqui e não na camada de
      efeitos (`units/ShieldAura`).
    */}
    <radialGradient id="shield-radial">
      <stop offset="0%" stopColor={PEDRA[50]} stopOpacity={0.1} />
      <stop offset="70%" stopColor={PEDRA[50]} stopOpacity={0} />
    </radialGradient>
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
  </defs>
);
