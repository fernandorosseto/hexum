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
// ─────────────────────────────────────────────────────────────
export const ReiGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Rei">
    <path d="M3 16 L3 7 L8 11 L12 5 L16 11 L21 7 L21 16 Z" fill="currentColor" />
    <path d="M3 18 H21 V21 H3 Z" fill="currentColor" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// CAVALEIRO — elmo de crista. Primitiva: retângulo (pesado, lento).
// ─────────────────────────────────────────────────────────────
export const CavaleiroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Cavaleiro">
    {/* Crista, e o elmo de topo CHATO — é o topo chato que separa o Cavaleiro
        do capuz pontudo do Assassino a 20px. */}
    <path d="M10.5 1.5 H13.5 V4 H10.5 Z" fill="currentColor" />
    <path d="M5.5 4 H18.5 V13 L12 21.5 L5.5 13 Z" fill="currentColor" />
    {/* Duas frestas de olho em diagonal. Era uma barra horizontal só, que
        lia como sinal de menos. */}
    <path d="M8 9.5 L11 10.8 V13.2 L8 11.9 Z" fill="#000" fillOpacity="0.6" stroke="none" />
    <path d="M16 9.5 L13 10.8 V13.2 L16 11.9 Z" fill="#000" fillOpacity="0.6" stroke="none" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// LANCEIRO — lança na diagonal. Primitiva: a diagonal (alcance).
// ─────────────────────────────────────────────────────────────
export const LanceiroGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Lanceiro">
    <path d="M21.5 2.5 L13.5 4.5 L19.5 10.5 Z" fill="currentColor" />
    {/* Haste longa e limpa. Tinha um segundo traço paralelo que lia como
        guarda de espada — e espada o Lanceiro não usa. */}
    <path d="M2.5 21.5 L16.5 7.5" strokeWidth={2.6} strokeLinecap="square" />
    <path d="M6.5 13.5 L9.5 16.5" strokeWidth={1.6} strokeLinecap="square" transform="rotate(90 8 15)" />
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
    <path d="M10 2 Q 2.5 12 10 22" strokeWidth={2.4} />
    <path d="M10 2 L10 22" strokeWidth={1.2} />
    <path d="M5 12 H17" strokeWidth={2.2} strokeLinecap="square" />
    <path d="M22 12 L16 8.5 V15.5 Z" fill="currentColor" />
    <path d="M5 12 L8.5 9.2 M5 12 L8.5 14.8" strokeWidth={1.6} strokeLinecap="square" />
  </Glifo>
);

// ─────────────────────────────────────────────────────────────
// ASSASSINO — capuz de ponta. Primitiva: triângulo (rápido, letal).
// ─────────────────────────────────────────────────────────────
export const AssassinoGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Assassino">
    <path d="M12 1.5 L19.5 11 L17.5 22 H6.5 L4.5 11 Z" fill="currentColor" />
    {/* O vazio do capuz é LARGO: era um zigue-zague fino que sumia e deixava
        a peça como um pentágono chapado. */}
    <path d="M7 10.5 Q12 17 17 10.5 L17 14.5 Q12 21 7 14.5 Z" fill="#000" fillOpacity="0.62" stroke="none" />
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
// ESTRUTURA (Muralha de Gelo) — alvenaria cortada. Primitiva:
// retângulo, topo em cristal.
// ─────────────────────────────────────────────────────────────
export const EstruturaGlyph: React.FC<GlyphProps> = (p) => (
  <Glifo {...p} nome="Estrutura">
    <path d="M3 8 L6 4 H18 L21 8 V21 H3 Z" fill="currentColor" />
    <path d="M3 13 H21 M9 8 V13 M15 13 V21 M9 8 V4 M15 8 V4"
      stroke="#000" strokeOpacity="0.45" strokeWidth={1.4} />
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
