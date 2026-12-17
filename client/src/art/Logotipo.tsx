import React from 'react';
import { LATAO, PEDRA, TIPO } from './tokens';
import {
  MARCA_VIEWBOX, campoDaMarca, coroaDaMarca, vazioDaMarca,
} from './marcaCaminhos';

/**
 * ============================================================
 *  art/Logotipo.tsx
 *  A MARCA e o LOCKUP — vetor, e o fim da dívida de asset.
 *
 *  O logo era um PNG de 8,9 MB (2816×1536), sozinho maior que todo o resto
 *  do `dist/`. Trocar por WebP não resolveria nada do que importa: raster não
 *  serve a 32px no favicon nem a 1200px na loja, e aquele desenho usava o par
 *  de cor de jogador APOSENTADO (verde e roxo) na porta de entrada de um jogo
 *  que pinta azul e vermelho no tabuleiro.
 *
 *  O que sobrou da coroa antiga é o que sobrevive à silhueta: três pontas e
 *  uma faixa. As catorze cabeças pintadas atrás dela já eram ilegíveis a
 *  128px — é o teste de 32px do `Design_Visual.md` §11 aplicado à marca.
 *
 *  A geometria mora em `marcaCaminhos.ts`, sem React e sem cor, porque o
 *  favicon precisa dela e não pode importar componente.
 * ============================================================
 */

interface MarcaProps {
  /** Altura (e largura) em px. O desenho é quadrado. */
  tamanho?: number;
  /** Em silhueta, para o teste do `Design_Visual.md` §11. */
  chapada?: boolean;
  titulo?: string;
}

/**
 * A MARCA sozinha: campo hexagonal, aro de latão, coroa.
 *
 * É o que vai no favicon, no ícone de loja e em qualquer lugar pequeno
 * demais para a palavra. Três tons e nada mais — a 32px, o quarto tom vira
 * sujeira.
 */
export const MarcaHexum: React.FC<MarcaProps> = ({ tamanho = 96, chapada = false, titulo = 'Hexum' }) => (
  <svg
    width={tamanho}
    height={tamanho}
    viewBox={MARCA_VIEWBOX}
    role="img"
    aria-label={titulo}
    data-marca="hexum"
  >
    <polygon
      points={campoDaMarca()}
      fill={chapada ? PEDRA[900] : PEDRA[800]}
      stroke={chapada ? PEDRA[900] : LATAO.escuro}
      strokeWidth={3}
      strokeLinejoin="round"
    />
    <path
      d={`${coroaDaMarca()} ${vazioDaMarca()}`}
      fillRule="evenodd"
      fill={chapada ? PEDRA[50] : LATAO.claro}
    />
  </svg>
);

interface LogotipoProps {
  /**
   * Largura em CSS (`360`, `'18rem'`), para quem desenha fora do Tailwind —
   * a folha da marca, por exemplo. A altura NÃO vem por prop: sai do
   * `viewBox` pela proporção intrínseca, que é o que deixa o lockup seguir a
   * coluna sem ponto de corte e sem deformar.
   *
   * **Quem usa classe de largura NÃO passa isto.** Estilo inline ganha de
   * classe, então `largura="100%"` com `md:w-[340px]` ao lado apaga TODOS os
   * pontos de corte sem um aviso sequer: o lockup passa a medir o que o
   * contêiner medir, e no menu ele saía 300px no desktop e 358px no celular —
   * maior no aparelho menor, que é o contrário do que a escala responsiva
   * existe para fazer. Medido no navegador, nos quatro tamanhos.
   */
  largura?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/** A proporção do lockup: marca em cima, palavra embaixo. */
const CAIXA = { largura: 320, altura: 196 } as const;

/**
 * O LOCKUP: marca e palavra, numa peça só.
 *
 * A palavra é Cinzel 700 de verdade, não contorno convertido: a fonte está no
 * repositório (`assets/fontes/`, OFL 1.1) e é a display do projeto. Vetor que
 * escala, e uma fonte a menos para manter em dois formatos.
 */
export const Logotipo: React.FC<LogotipoProps> = ({ largura, className, style }) => (
  <svg
    viewBox={`0 0 ${CAIXA.largura} ${CAIXA.altura}`}
    preserveAspectRatio="xMidYMid meet"
    role="img"
    aria-label="Hexum"
    className={className}
    style={{ ...(largura === undefined ? null : { width: largura }), height: 'auto', ...style }}
    data-logotipo="hexum"
  >
    <g transform="translate(160, 56) scale(1.02)">
      <polygon
        points={campoDaMarca()}
        fill={PEDRA[800]}
        stroke={LATAO.escuro}
        strokeWidth={3}
        strokeLinejoin="round"
      />
      <path d={`${coroaDaMarca()} ${vazioDaMarca()}`} fillRule="evenodd" fill={LATAO.claro} />
    </g>

    {/* A régua: a mesma aresta de latão das molduras, separando marca e palavra. */}
    <rect x={56} y={126} width={208} height={2} fill={LATAO.escuro} />

    <text
      x={160}
      y={176}
      textAnchor="middle"
      fontFamily={TIPO.familia.display}
      fontWeight={700}
      fontSize={46}
      letterSpacing={10}
      fill={LATAO.claro}
      // O rastreio empurra a palavra para a direita (o espaço entra DEPOIS da
      // última letra), então ela volta meia letra para ficar mesmo centrada.
      dx={-5}
    >
      HEXUM
    </text>
  </svg>
);
