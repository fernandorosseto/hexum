// ============================================================
//  ui/Tipografia.tsx
//  Onde a fonte de DISPLAY tem permissão de aparecer.
//
//  Cinzel é capitular romana inscricional: ela paga em caixa alta e grande, e
//  CUSTA em qualquer outro lugar — minúscula dela é versalete, e algarismo
//  dela tem desenho de texto, que estraga o relógio do HUD. Medido lado a
//  lado antes de escolher (`assets/fontes/README.md`).
//
//  Por isso ela não sai solta em `style`: sai por estes dois componentes, que
//  já trazem a caixa alta e o rastreio junto. Número e nome de carta NÃO
//  passam por aqui.
// ============================================================
import React from 'react';
import { TIPO } from '../art/tokens';
import { varTema } from '../art/tema';

export interface TextoProps {
  /** `moldura` para texto sobre chrome escuro; `claro` sobre superfície clara. */
  sobre?: 'moldura' | 'claro';
  tamanho?: number;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

/** Título de tela. O único lugar onde a display vem grande. */
export const Titulo: React.FC<TextoProps & { como?: 'h1' | 'h2' | 'h3' }> = ({
  sobre = 'moldura', tamanho = TIPO.display, como = 'h1',
  className = '', style, children,
}) => React.createElement(
  como,
  {
    className,
    style: {
      margin: 0,
      fontFamily: TIPO.familia.display,
      fontSize: tamanho,
      fontWeight: TIPO.peso.negro,
      textTransform: 'uppercase' as const,
      letterSpacing: '0.12em',
      lineHeight: 1.1,
      color: sobre === 'claro' ? varTema('texto') : varTema('molduraTexto'),
      ...style,
    },
  },
  children,
);

/** Rótulo de faixa e de seção: pequeno, caixa alta, muito rastreado. */
export const Rotulo: React.FC<TextoProps> = ({
  sobre = 'moldura', tamanho = TIPO.micro, className = '', style, children,
}) => (
  <span
    className={className}
    style={{
      fontFamily: TIPO.familia.display,
      fontSize: tamanho,
      fontWeight: TIPO.peso.negro,
      textTransform: 'uppercase',
      letterSpacing: TIPO.rastreio.titulo,
      lineHeight: 1.2,
      color: sobre === 'claro' ? varTema('textoFraco') : varTema('molduraTextoFraco'),
      ...style,
    }}
  >
    {children}
  </span>
);
