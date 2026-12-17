import { GLIFOS_POR_CLASSE } from '../art/glyphMap';

/**
 * Ícone por classe de unidade.
 *
 * O que havia aqui além disto morreu na 7.5, e é instrutivo: `UNIT_ART_COLORS`
 * dava a cada classe um tema de cor PRÓPRIO (oito gradientes), contra a regra
 * de que tipo e dono se dizem por forma e por esmalte — e `ARTIFACT_ICONS` /
 * `SPELL_ICONS` eram emoji, com ids que já não existiam no baralho
 * (`art_escudo`, `art_montante`). Hoje toda carta tem glifo:
 * `art/CardGlyph.tsx` e `art/cardGlyphMap.ts`.
 */
/** Ícone de classe: componente SVG. */
export type ClassIcon = React.FC<{ className?: string; size?: number }>;

export const CLASS_ICONS: Record<string, ClassIcon> = GLIFOS_POR_CLASSE;
