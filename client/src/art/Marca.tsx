import React from 'react';

/**
 * As marcas de ATAQUE e VIDA.
 *
 * Eram os emoji ⚔ e ♥, escritos direto no texto — no tabuleiro, na mão e na
 * tela de carta. Emoji é cor e fonte de TERCEIRO: o de espadas cruzadas cai
 * para um contorno fino em quase toda fonte de sistema e, ao lado do número,
 * lê como um "x" solto; o coração sai colorido em algumas e preto em outras,
 * furando o esmalte do dono. Visto no navegador, não no teste.
 *
 * Aqui são desenho, na MESMA grade de 24 dos glifos de unidade e de carta
 * (`tokens.GRADE`), e pintam por `currentColor` como todo o resto — ver a §4
 * do CLAUDE.md. Têm que sobreviver a 12px, que é o tamanho na peça.
 */
export interface MarcaProps {
  size?: number;
  className?: string;
}

const Marca: React.FC<MarcaProps & { nome: string; children: React.ReactNode }> = ({
  size = 24, className = '', nome, children,
}) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth={0}
    className={className} data-marca={nome} aria-hidden
    style={{ display: 'block', flexShrink: 0 }}
  >
    {children}
  </svg>
);

/** Espada de ponta para cima. Cheia, porque a 12px lâmina fina some. */
export const MarcaAtaque: React.FC<MarcaProps> = (p) => (
  <Marca {...p} nome="ataque">
    <path d="M12 1.6 L16 8 V12.4 H8 V8 Z" fill="currentColor" stroke="none" />
    <path d="M4.6 12.8 H19.4 V15.4 H4.6 Z" fill="currentColor" stroke="none" />
    <path d="M10.6 15.4 H13.4 V21.6 H10.6 Z" fill="currentColor" stroke="none" />
  </Marca>
);

/** Coração. Dois arcos e um bico — nada de recorte interno a 12px. */
export const MarcaVida: React.FC<MarcaProps> = (p) => (
  <Marca {...p} nome="vida">
    <path
      d="M12 21.2 L3.4 12.6 A 5 5 0 0 1 12 6.8 A 5 5 0 0 1 20.6 12.6 Z"
      fill="currentColor" stroke="none"
    />
  </Marca>
);
