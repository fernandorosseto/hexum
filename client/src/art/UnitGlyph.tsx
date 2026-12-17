import React from 'react';
import { GRADE } from './tokens';

/**
 * GLIFO DE UNIDADE — a peça desenhada, no lugar dos PNGs que saíram.
 *
 * Estes são glifos PROVISÓRIOS: existem para o jogo continuar jogável e para
 * provar as regras de desenho na prática. A arte definitiva substitui os
 * caminhos aqui, uma classe por vez, SEM tocar em mais nenhum arquivo — é esse
 * o ponto de ter um só lugar.
 *
 * AS REGRAS (ver `Design_Visual.md` §4):
 *
 * 1. Grade de 24×24 com 2 de margem. Nada encosta na borda do viewBox.
 * 2. `currentColor` no traço e no preenchimento. Quem pinta é quem usa —
 *    é assim que a MESMA peça serve ao p1 e ao p2 sem segunda arte.
 * 3. Silhueta primeiro: a classe tem que ser reconhecível em PRETO, a 24px.
 *    Há teste para o tamanho; o olho é seu.
 * 4. Uma coisa, e só uma, rompe o círculo da medalha — é o gancho de
 *    silhueta (a ponta da lança, o arco, a crista do elmo).
 * 5. Primitiva dominante por papel: triângulo = rápido/letal,
 *    retângulo = pesado/lento, círculo = sagrado, hexágono = arcano.
 *    É o que faz duas peças não se confundirem de longe.
 * 6. Sem gradiente, sem filtro, sem sombra interna. O brilho mora na medalha,
 *    não no glifo.
 */

const V = `0 0 ${GRADE.lado} ${GRADE.lado}`;

export interface GlyphProps {
  /** Lado em pixels. O glifo é quadrado. */
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  /** Título acessível; sem ele o SVG é decorativo. */
  title?: string;
}

/** Casca comum: viewBox, acessibilidade e as regras de traço. */
const Glifo: React.FC<GlyphProps & { nome: string; children: React.ReactNode }> = ({
  size = 32, className = '', style, title, nome, children,
}) => (
  <svg
    viewBox={V}
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={GRADE.traco}
    strokeLinejoin="miter"
    strokeLinecap="butt"
    className={className}
    style={style}
    role={title ? 'img' : undefined}
    aria-hidden={title ? undefined : true}
    // Marca de qual glifo é. O teste pergunta por ela em vez de perguntar pelo
    // MEIO do desenho (era `querySelector('image')`, que só valia enquanto a
    // arte fosse PNG). Trocar o desenho não pode quebrar teste de fiação.
    data-glifo={nome}
  >
    {title && <title>{title}</title>}
    {children}
  </svg>
);

// ─────────────────────────────────────────────────────────────
// REI — coroa. Primitiva: círculo (autoridade), gancho: as pontas.
// As pedras do aro são BURACOS (`evenodd`), não pontos escuros por cima:
// é o esmalte do dono que aparece por dentro da coroa.
// ─────────────────────────────────────────────────────────────
export const ReiGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Rei">
    <path d="M3 16 L3 7 L8 11 L12 5 L16 11 L21 7 L21 16 Z" fill="currentColor" stroke="none" />
    <path
      d="M3 18 H21 V21.5 H3 Z M6.2 19.1 H8.4 V20.4 H6.2 Z M10.9 19.1 H13.1 V20.4 H10.9 Z M15.6 19.1 H17.8 V20.4 H15.6 Z"
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// CAVALEIRO — elmo de crista. Primitiva: retângulo (pesado, lento).
// Topo CHATO e ombro reto: é o INVERSO do Assassino, que afina para cima.
// ─────────────────────────────────────────────────────────────
export const CavaleiroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Cavaleiro">
    {/* Crista em bloco. Era uma lasca de 3×2,5 que sumia a 32px. */}
    <path d="M9.6 2 H14.4 V5 H9.6 Z" fill="currentColor" stroke="none" />
    {/*
      O elmo, com as FRESTAS DE OLHO como buraco no mesmo caminho. Eram
      `fill="#000" opacity=.6` por cima: na folha de contato, em silhueta, o
      elmo virava uma pá chapada. Detalhe que depende de cor não é detalhe —
      é a mesma lição do tabuleiro, na peça.
    */}
    <path
      d="M5.5 5 H18.5 V13 L12 21.8 L5.5 13 Z M7.9 9.3 L11 10.7 V13.4 L7.9 12 Z M16.1 9.3 L13 10.7 V13.4 L16.1 12 Z"
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// LANCEIRO — a ARMA DE HASTE, na vertical. Primitiva: o retângulo longo.
//
// Era uma lança na diagonal com cabeça triangular larga, e a folha de contato
// disse o óbvio: em silhueta aquilo É uma flecha — exatamente o glifo do
// Arqueiro, só que maior. Duas classes com a mesma leitura.
//
// O que separa um lanço de uma flecha não é o tamanho: é a LÂMINA ESTREITA e
// as ORELHAS logo abaixo dela (a travessa do chuço, que impede a arma de
// entrar demais). Flecha nenhuma tem travessa. Mais: na vertical, o Lanceiro
// deixa de disputar o eixo diagonal com a flecha do Arqueiro, que é
// horizontal.
// ─────────────────────────────────────────────────────────────
export const LanceiroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Lanceiro">
    {/* Lâmina longa e estreita: é ela que tem que dominar a massa. */}
    <path d="M12 1.6 L14.8 7 L12 11.2 L9.2 7 Z" fill="currentColor" stroke="none" />
    {/*
      As ORELHAS. Foram uma travessa reta de 11 de largura na primeira volta,
      e a folha devolveu uma CRUZ LATINA — ou seja, o glifo do Clérigo. Agora
      são dois esporões curtos e inclinados para baixo, que é o desenho real
      da peça (eles param o golpe, não guardam a mão) e não fecham cruz.
    */}
    <path d="M12 10.2 L5.8 12.6 L12 13 Z" fill="currentColor" stroke="none" />
    <path d="M12 10.2 L18.2 12.6 L12 13 Z" fill="currentColor" stroke="none" />
    <path d="M10.6 10.4 H13.4 V21.8 H10.6 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// ARQUEIRO — arco e flecha. Gancho: a flecha, que sai pela direita.
// ─────────────────────────────────────────────────────────────
export const ArqueiroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Arqueiro">
    {/* O arco curva para a ESQUERDA e a flecha sai pela direita. Curvando
        para o mesmo lado da flecha, arco e corda fechavam um "D" chapado —
        era o que aparecia na mão a 34px. Foi o teste de 32px que pegou. */}
    <path d="M9.5 2 Q 2.2 12 9.5 22" strokeWidth={3} />
    <path d="M9.5 2 L9.5 22" strokeWidth={1.2} />
    {/* A flecha ganhou MASSA: a 20px o conjunto todo era fio, e sumia. Os
        dois riscos de empena saíram pelo mesmo motivo. */}
    <path d="M6 12 H16" strokeWidth={2.8} strokeLinecap="square" />
    <path d="M22 12 L15 7.8 V16.2 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// ASSASSINO — ADAGA NA DIAGONAL. Primitiva: o triângulo (a lâmina).
//
// Duas trocas, nesta ordem, e as duas vieram da folha de contato:
//
// 1. Era um capuz. Em silhueta virava pentágono chapado — o vão do rosto era
//    `fill="#000"` por cima e evaporava — e a 20px ficava a dois pixels do
//    elmo do Cavaleiro.
// 2. Virou um par de adagas CRUZADAS, e o X era único no conjunto, mas as
//    duas guardas se encontram no centro de rotação: a 32px aquilo é um
//    borrão com quatro pernas.
//
// O que resolveu foi a DIAGONAL — que só ficou livre quando o Lanceiro foi
// para a vertical. Hoje nenhuma outra peça é diagonal: o Arqueiro é
// horizontal, o Lanceiro é vertical, o resto é simétrico. Uma lâmina só, a
// 60° (grade de `ANGULOS`), curta e larga: rápida e letal, lida de longe.
// ─────────────────────────────────────────────────────────────
export const AssassinoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Assassino">
    <g transform="rotate(-30 12 12)">
      <path d="M12 1.6 L14.6 8.4 V13.2 H9.4 V8.4 Z" fill="currentColor" stroke="none" />
      <path d="M7.4 13.2 H16.6 V15.4 H7.4 Z" fill="currentColor" stroke="none" />
      <path d="M10.9 15.4 H13.1 V20.4 H10.9 Z" fill="currentColor" stroke="none" />
      <path d="M9.6 20.4 H14.4 V22.4 H9.6 Z" fill="currentColor" stroke="none" />
    </g>
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// ALQUIMISTA (e o apelido Mago) — selo arcano. Primitiva: hexágono,
// que é o motivo do jogo inteiro. Gancho: os raios.
// ─────────────────────────────────────────────────────────────
export const AlquimistaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Alquimista">
    <path d="M12 3 L19 7 V15 L12 19 L5 15 V7 Z" strokeWidth={2.2} />
    <circle cx="12" cy="11" r="3.2" fill="currentColor" stroke="none" />
    <path d="M12 19 V22 M5 15 L2.5 16.5 M19 15 L21.5 16.5" strokeWidth={1.8} strokeLinecap="square" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// CLÉRIGO — cruz dentro de halo. Primitiva: círculo (sagrado).
// ─────────────────────────────────────────────────────────────
export const ClerigoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Clerigo">
    <circle cx="12" cy="12" r="9" strokeWidth={2} />
    <path d="M10.5 5 H13.5 V10.5 H19 V13.5 H13.5 V21 H10.5 V13.5 H5 V10.5 H10.5 Z" fill="currentColor" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// ESTRUTURA (Muralha de Gelo) — MURALHA AMEADA. Primitiva: retângulo.
//
// Era um bloco de topo chanfrado com riscos escuros por dentro, e a folha de
// contato leu "caixa" — nos dois tamanhos pequenos, "caixa fechada". O que
// diz muralha é a AMEIA: o dente de cima, que é recorte de silhueta e não
// textura. As juntas viraram buraco pelo mesmo motivo do elmo.
// ─────────────────────────────────────────────────────────────
export const EstruturaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Estrutura">
    <path
      d={
        // A AMEIA: três dentes de 4,3 com vãos de 3 e 5 de fundo. Na
        // primeira volta o vão tinha 2,3 por 3,5 e a folha devolveu "caixa
        // com tampa" — recorte raso demais o olho preenche.
        'M2.5 5 H6.6 V11 H10 V5 H14 V11 H17.4 V5 H21.5 V21.5 H2.5 Z' +
        // As juntas, como BURACO. A fiada horizontal é PARTIDA ao meio: de
        // ponta a ponta ela lia como linha de tampa, não como alvenaria.
        ' M4.8 15.7 H11.2 V16.6 H4.8 Z' +
        ' M12.8 15.7 H19.2 V16.6 H12.8 Z' +
        ' M11.55 11.4 H12.45 V15.7 H11.55 Z' +
        ' M7.55 16.6 H8.45 V20.2 H7.55 Z' +
        ' M15.55 16.6 H16.45 V20.2 H15.55 Z'
      }
      fill="currentColor"
      fillRule="evenodd" stroke="none" />
  </Glifo>
);

/** Glifo de reserva: classe que ainda não tem desenho não some do tabuleiro. */
export const DesconhecidoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Desconhecido">
    <path d="M12 3 L19 7 V15 L12 19 L5 15 V7 Z" strokeWidth={2.2} />
    <path d="M12 9 V13" strokeWidth={2.4} strokeLinecap="square" />
    <circle cx="12" cy="16" r="1.2" fill="currentColor" stroke="none" />
  </Glifo>
);

/**
 * Despachante: a classe entra como DADO e sai o desenho.
 *
 * É um `switch` e não um mapa porque escolher o componente durante o render e
 * montá-lo em JSX é exatamente o que o React Compiler proíbe ("Cannot create
 * components during render"). O mapa continua existindo em `glyphMap.ts`, para
 * quem precisa da lista e não do render.
 */
export const UnitGlyph: React.FC<GlyphProps & { unitClass: string }> = ({ unitClass, ...p }) => {
  switch (unitClass) {
    case 'Rei': return <ReiGlyph {...p} />;
    case 'Cavaleiro': return <CavaleiroGlyph {...p} />;
    case 'Lanceiro': return <LanceiroGlyph {...p} />;
    case 'Arqueiro': return <ArqueiroGlyph {...p} />;
    case 'Assassino': return <AssassinoGlyph {...p} />;
    case 'Mago':
    case 'Alquimista': return <AlquimistaGlyph {...p} />;
    case 'Clerigo': return <ClerigoGlyph {...p} />;
    case 'Estrutura': return <EstruturaGlyph {...p} />;
    default: return <DesconhecidoGlyph {...p} />;
  }
};
