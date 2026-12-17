// ============================================================
//  ui/Botao.tsx
//  O botão. Cortado a 30°, como tudo.
//
//  `latao` é o metal do jogo, e é por isso que ele não se repete: numa tela
//  só UMA ação é a ação. O resto é `neutro` ou `fantasma`.
// ============================================================
import React from 'react';
import { corteCss, LATAO, PEDRA, TIPO, ESPACO, ELEVACAO } from '../art/tokens';
import { varTema } from '../art/tema';

export type TomDeBotao = 'latao' | 'neutro' | 'fantasma';
export type TamanhoDeBotao = 'pequeno' | 'medio' | 'grande';

const MEDIDAS: Record<TamanhoDeBotao, { fonte: number; px: number; py: number; perna: number }> = {
  pequeno: { fonte: TIPO.micro, px: ESPACO.md, py: ESPACO.xs, perna: 6 },
  medio: { fonte: TIPO.micro, px: ESPACO.lg, py: ESPACO.sm, perna: 8 },
  grande: { fonte: TIPO.corpo, px: ESPACO.xl, py: ESPACO.md, perna: 10 },
};

export interface BotaoProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'style'> {
  tom?: TomDeBotao;
  tamanho?: TamanhoDeBotao;
  /** Ocupa a largura do contêiner. */
  esticar?: boolean;
  style?: React.CSSProperties;
}

export const Botao: React.FC<BotaoProps> = ({
  tom = 'neutro', tamanho = 'medio', esticar = false,
  className = '', style, disabled, children, ...resto
}) => {
  const m = MEDIDAS[tamanho];
  const fundo =
    tom === 'latao' ? LATAO.base
      : tom === 'neutro' ? varTema('molduraAlta')
        : 'transparent';
  const cor = tom === 'latao' ? PEDRA[900] : varTema('molduraTexto');

  return (
    <button
      {...resto}
      disabled={disabled}
      className={className}
      style={{
        clipPath: corteCss(m.perna),
        border: 'none',
        background: fundo,
        color: cor,
        padding: `${m.py}px ${m.px}px`,
        width: esticar ? '100%' : undefined,
        fontFamily: TIPO.familia.texto,
        fontSize: m.fonte,
        fontWeight: TIPO.peso.display,
        textTransform: 'uppercase',
        letterSpacing: TIPO.rastreio.largo,
        lineHeight: 1.2,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.35 : 1,
        boxShadow: tom === 'fantasma' ? 'none' : ELEVACAO.baixa,
        transition: 'opacity 150ms ease, filter 150ms ease',
        ...style,
      }}
    >
      {children}
    </button>
  );
};
