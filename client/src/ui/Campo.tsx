// ============================================================
//  ui/Campo.tsx
//  O campo de texto, cortado a 30°.
//
//  Eram seis inputs com `bg-white/5 border border-white/10 rounded-xl
//  focus:border-amber-500/50` copiado em cada um. O foco aqui é um aro de
//  LATÃO desenhado por `boxShadow` — `border` some junto com o canto quando
//  há `clip-path`, exatamente como no `Painel`.
// ============================================================
import React from 'react';
import { corteCss, LATAO, TIPO, ESPACO } from '../art/tokens';
import { varTema } from '../art/tema';

export interface CampoProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'style'> {
  perna?: number;
  style?: React.CSSProperties;
}

export const Campo: React.FC<CampoProps> = ({ perna = 8, className = '', style, ...resto }) => {
  const [focado, setFocado] = React.useState(false);
  return (
    <input
      {...resto}
      className={className}
      onFocus={e => { setFocado(true); resto.onFocus?.(e); }}
      onBlur={e => { setFocado(false); resto.onBlur?.(e); }}
      style={{
        width: '100%',
        padding: `${ESPACO.md}px ${ESPACO.lg}px`,
        clipPath: corteCss(perna),
        border: 'none', outline: 'none',
        background: varTema('molduraAlta'),
        color: varTema('molduraTexto'),
        fontFamily: TIPO.familia.texto,
        fontSize: TIPO.corpo,
        boxShadow: focado ? `inset 0 0 0 2px ${LATAO.base}` : 'none',
        transition: 'box-shadow 150ms ease',
        ...style,
      }}
    />
  );
};
