import type React from 'react';
import {
  ReiGlyph, CavaleiroGlyph, LanceiroGlyph, ArqueiroGlyph, AssassinoGlyph,
  AlquimistaGlyph, ClerigoGlyph, EstruturaGlyph, DesconhecidoGlyph,
  type GlyphProps,
} from './UnitGlyph';

/**
 * Classe → glifo, como DADO.
 *
 * Mora fora do `.tsx` por dois motivos: o arquivo de componentes só pode
 * exportar componentes (regra do fast refresh) e, mais importante, quem
 * percorre a lista — os testes, o `CLASS_ICONS` — não está renderizando.
 * Para DESENHAR num componente, use `<UnitGlyph unitClass={...} />`.
 *
 * `Mago` é apelido de `Alquimista` (CLAUDE.md §4): mesmo desenho, como o motor
 * já faz com `getUnitCard`.
 */
export const GLIFOS_POR_CLASSE: Record<string, React.FC<GlyphProps>> = {
  Rei: ReiGlyph,
  Cavaleiro: CavaleiroGlyph,
  Lanceiro: LanceiroGlyph,
  Arqueiro: ArqueiroGlyph,
  Assassino: AssassinoGlyph,
  Mago: AlquimistaGlyph,
  Alquimista: AlquimistaGlyph,
  Clerigo: ClerigoGlyph,
  Estrutura: EstruturaGlyph,
};

/** Devolve sempre um glifo — classe desconhecida cai no de reserva. */
export function glifoDaClasse(unitClass: string): React.FC<GlyphProps> {
  return GLIFOS_POR_CLASSE[unitClass] ?? DesconhecidoGlyph;
}
