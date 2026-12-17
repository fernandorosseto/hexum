// ============================================================
//  ui/BotaoFlutuante.tsx
//  O botão que flutua sobre o tabuleiro: FAB do celular e barra do desktop.
//
//  Existe pelo mesmo motivo do `Painel`: eram cinco botões flutuantes, cada um
//  com o seu `rounded-full bg-gradient-to-br from-blue-500 to-blue-700
//  border-blue-400/60 shadow-[0_4px_20px_rgba(59,130,246,0.5)]` — e o azul era
//  a cor do p1, o roxo a cor ANTIGA do p2. Cor de jogador não fala de botão.
//
//  Aqui ligado é LATÃO e desligado é pedra da moldura. O contorno é o corte de
//  30°, não `rounded-full`: redondo é a MEDALHA da peça, e repetir o círculo
//  no chrome faz o botão competir com o tabuleiro.
// ============================================================
import React from 'react';
import { corteCss, LATAO, PEDRA, ESPACO, ELEVACAO } from '../art/tokens';
import { varTema } from '../art/tema';

export interface BotaoFlutuanteProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'style'> {
  /** Aceso = latão; apagado = pedra. */
  aceso?: boolean;
  /** Lado em px do botão quadrado. Ignorado em `barra`. */
  lado?: number;
  /** Barra horizontal com ícone + rótulo, em vez do quadrado do celular. */
  barra?: boolean;
  style?: React.CSSProperties;
}

export const BotaoFlutuante: React.FC<BotaoFlutuanteProps> = ({
  aceso = false, lado = 44, barra = false,
  className = '', style, children, ...resto
}) => {
  const perna = barra ? 7 : Math.round(lado * 0.26);
  return (
    <button
      {...resto}
      className={className}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: barra ? ESPACO.sm : undefined,
        width: barra ? undefined : lado,
        height: barra ? undefined : lado,
        padding: barra ? `${ESPACO.sm}px ${ESPACO.md}px` : 0,
        clipPath: corteCss(perna),
        border: 'none',
        background: aceso ? LATAO.base : varTema('molduraAlta'),
        color: aceso ? PEDRA[900] : varTema('molduraTexto'),
        boxShadow: ELEVACAO.alta,
        cursor: 'pointer',
        transition: 'background 150ms ease, color 150ms ease',
        ...style,
      }}
    >
      {children}
    </button>
  );
};
