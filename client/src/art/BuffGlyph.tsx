/**
 * GLIFOS DE ESTADO.
 *
 * Mesma grade e mesmas regras dos glifos de unidade (`UnitGlyph.tsx`): 24×24,
 * margem 2, só os ângulos do hexágono, curva só onde a forma É curva, e
 * `currentColor` — o glifo não sabe de que cor é.
 *
 * Por que existem: até a 7.3 TODO estado desenhava a letra "b". A informação
 * de qual estado era vinha da aura colorida no tile — veneno verde, queimadura
 * laranja, atordoamento ciano —, e eram essas auras que faziam o tabuleiro ter
 * nove cores de sinal competindo. Tirar a aura sem desenhar os estados
 * perderia a informação; é por isso que a 7.3 é "latão + FORMA" e não só
 * "menos cor".
 *
 * Traço 2,4 (mais pesado que o 2 das unidades) porque estes desenham a ~22px,
 * no anel da peça, e não a 90px no centro dela.
 */
import React from 'react';

interface GlyphProps {
  size?: number;
  className?: string;
}

const casca = (size: number, className: string) => ({
  viewBox: '0 0 24 24',
  width: size,
  height: size,
  fill: 'none' as const,
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
});

/** Veneno: a gota. */
export const PoisonGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="poison">
    <path d="M12 2.5 L5 13.5 Q5 21.5 12 21.5 Q19 21.5 19 13.5 Z" />
    <path d="M9 13 L15 13" strokeWidth={1.8} />
  </svg>
);

/** Queimadura: a chama, nos ângulos do hexágono. */
export const BurnGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="burn">
    <path d="M12 2 L6 11 L8.5 11 L5.5 16.5 Q5.5 21.5 12 21.5 Q18.5 21.5 18.5 16.5 L13 8 L12 11 Z" />
  </svg>
);

/** Sangramento: três gotas em queda. */
export const BleedGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="bleed">
    <path d="M7 3 L4 8.5 Q4 12 7 12 Q10 12 10 8.5 Z" strokeWidth={2} />
    <path d="M17 7 L14.5 11.5 Q14.5 14.5 17 14.5 Q19.5 14.5 19.5 11.5 Z" strokeWidth={2} />
    <path d="M10.5 14 L8 18.5 Q8 21.5 10.5 21.5 Q13 21.5 13 18.5 Z" strokeWidth={2} />
  </svg>
);

/** Atordoado: o arco de estrelas em volta da cabeça. */
export const StunGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="stun">
    <path d="M3 13 Q12 3 21 13" />
    <circle cx="3" cy="14.5" r="2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="4" r="2" fill="currentColor" stroke="none" />
    <circle cx="21" cy="14.5" r="2" fill="currentColor" stroke="none" />
    <path d="M6 20 L18 20" strokeWidth={2} />
  </svg>
);

/** Escudo: a peça protegida. O mesmo corte do resto do jogo. */
export const ShieldGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="shield">
    <path d="M12 2 L20.5 5.5 V12 Q20.5 18.5 12 22 Q3.5 18.5 3.5 12 V5.5 Z" />
  </svg>
);

/** Invulnerável: o escudo FECHADO, com o selo hexagonal dentro. */
export const InvulnerableGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="invulnerable">
    <path d="M12 2 L20.5 5.5 V12 Q20.5 18.5 12 22 Q3.5 18.5 3.5 12 V5.5 Z" />
    <path d="M12 7.5 L15.8 9.7 V14.1 L12 16.3 L8.2 14.1 V9.7 Z" strokeWidth={1.8} fill="currentColor" fillOpacity={0.25} stroke="none" />
  </svg>
);

/** Imune a distância: a flecha detida pela parede. */
export const ImmuneRangedGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="immune_ranged">
    <path d="M19.5 3.5 V20.5" />
    <path d="M2.5 12 H13" strokeWidth={2} />
    <path d="M9.5 8 L13.5 12 L9.5 16" strokeWidth={2} />
  </svg>
);

/** Provocar: o brado — o alvo e as ondas saindo dele. */
export const TauntGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="taunt">
    <circle cx="8" cy="12" r="4" fill="currentColor" stroke="none" />
    <path d="M13.5 7.5 Q16.5 12 13.5 16.5" strokeWidth={2} />
    <path d="M17.5 4.5 Q22 12 17.5 19.5" strokeWidth={2} />
  </svg>
);

/** Fúria: as duas setas para cima. Ataque subindo. */
export const FuryGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="fury">
    <path d="M4.5 12.5 L12 5 L19.5 12.5" />
    <path d="M4.5 20 L12 12.5 L19.5 20" />
  </svg>
);

/** Medo: as duas setas para baixo. É a fúria ao contrário, de propósito. */
export const FearGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="fear">
    <path d="M4.5 4 L12 11.5 L19.5 4" />
    <path d="M4.5 11.5 L12 19 L19.5 11.5" />
  </svg>
);

/** Enraizado: o chão e as raízes. A peça não sai da casa. */
export const RootedGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="rooted">
    <path d="M3 8.5 H21" />
    <path d="M12 8.5 V21" />
    <path d="M12 13 L6.5 18.5" strokeWidth={2} />
    <path d="M12 13 L17.5 18.5" strokeWidth={2} />
  </svg>
);

/** Enjoo de invocação: a ampulheta. A peça ainda está chegando. */
export const SummoningSicknessGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="summoningSickness">
    <path d="M5 2.5 H19" />
    <path d="M5 21.5 H19" />
    <path d="M6.5 2.5 L17.5 21.5" />
    <path d="M17.5 2.5 L6.5 21.5" />
  </svg>
);

/** Reserva: estado que ainda não tem desenho. Visível de propósito. */
export const EstadoDesconhecidoGlyph: React.FC<GlyphProps> = ({ size = 24, className = '' }) => (
  <svg {...casca(size, className)} data-buff="desconhecido">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5 V13" />
    <circle cx="12" cy="17" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

/**
 * O despachante. É um `switch`, não um mapa de componentes, pelo mesmo motivo
 * do `UnitGlyph`: o React Compiler recusa componente criado durante o render.
 */
export const BuffGlyph: React.FC<GlyphProps & { buff: string }> = ({ buff, ...p }) => {
  switch (buff) {
    case 'poison': return <PoisonGlyph {...p} />;
    case 'burn': return <BurnGlyph {...p} />;
    case 'bleed': return <BleedGlyph {...p} />;
    case 'stun': return <StunGlyph {...p} />;
    case 'shield': return <ShieldGlyph {...p} />;
    case 'invulnerable': return <InvulnerableGlyph {...p} />;
    case 'immune_ranged': return <ImmuneRangedGlyph {...p} />;
    case 'taunt': return <TauntGlyph {...p} />;
    case 'fury': return <FuryGlyph {...p} />;
    case 'fear': return <FearGlyph {...p} />;
    case 'rooted': return <RootedGlyph {...p} />;
    case 'summoningSickness': return <SummoningSicknessGlyph {...p} />;
    default: return <EstadoDesconhecidoGlyph {...p} />;
  }
};
