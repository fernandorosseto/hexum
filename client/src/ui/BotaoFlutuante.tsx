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
//
//  O `display` SAI NA CLASSE, nunca no `style`. Estilo inline ganha de classe,
//  então enquanto ele era `style={{ display: 'flex' }}` o `hidden md:flex` de
//  quem chamava era letra morta — e o botão de ATALHOS, que é de teclado e
//  portanto só faz sentido no desktop, aparecia no celular em cima da PRIMEIRA
//  carta da mão e comia o clique dela. É a mesma armadilha do `Logotipo` com
//  `largura` e as classes de largura (§4 do CLAUDE.md): a mesma propriedade
//  escrita em dois lugares, e o inline vencendo em silêncio.
//
//  E a base é `flex`, não `inline-flex`: numa folha do Tailwind `.hidden` vem
//  DEPOIS de `.flex` e ANTES de `.inline-flex`, então com `inline-flex` o
//  `hidden` continuava perdendo — medido na folha construída, `.flex` em 8843,
//  `.hidden` em 8881, `.inline-flex` em 8925. Quem garante isso de verdade não
//  é a ordem da folha, é `npm run cliques`, que pergunta ao navegador se as 37
//  casas e as cartas da mão recebem clique.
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
      className={`flex items-center justify-center ${className}`}
      style={{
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
