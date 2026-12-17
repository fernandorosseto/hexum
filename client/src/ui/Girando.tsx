// ============================================================
//  ui/Girando.tsx
//  "Estou carregando" — em hexágono, não em círculo.
//
//  Eram três aneis girando com `border-t-indigo-400` / `border-t-amber-500`:
//  o CÍRCULO é a medalha da peça, e repeti-lo no chrome faz o indicador
//  competir com o tabuleiro. Aqui o contorno é o hexágono do jogo e o que
//  gira é um arco de latão sobre ele.
// ============================================================
import React from 'react';
import { pontosHexagono, LATAO } from '../art/tokens';

export const Girando: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden className="animate-spin">
    <polygon points={pontosHexagono(10)} fill="none" stroke={LATAO.escuro} strokeWidth={2} opacity={0.3} />
    <path
      d={`M 0 -10 L ${(10 * Math.sqrt(3) / 2).toFixed(2)} -5`}
      fill="none"
      stroke={LATAO.claro}
      strokeWidth={2.5}
      strokeLinecap="round"
    />
  </svg>
);
