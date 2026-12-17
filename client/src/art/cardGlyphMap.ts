import type React from 'react';
import { EstruturaGlyph, type GlyphProps } from './UnitGlyph';
import {
  EscudoGlyph, LaminaGlyph, ArcoGlyph, AdagasGlyph, AnelGlyph, CorcelGlyph,
  CoroaGlyph, TomoGlyph, AmuletoGlyph, EstandarteGlyph,
  AuraRunicaGlyph, RaioGlyph, TransfusaoGlyph, NevoaGlyph, PassosGlyph,
  MeteoroGlyph, BencaoGlyph, RaizesGlyph, FuriaGlyph, ReforcosGlyph,
  CartaDesconhecidaGlyph,
} from './CardGlyph';

/**
 * Id de carta → glifo, como DADO.
 *
 * Mora fora do `.tsx` pelo mesmo motivo de `glyphMap.ts`: o arquivo de
 * componentes só pode exportar componentes (fast refresh), e quem percorre a
 * lista — os testes, a folha de contato — não está renderizando. Para
 * DESENHAR, use `<CardGlyph cardId={...} />`.
 */
export const GLIFOS_POR_CARTA: Record<string, React.FC<GlyphProps>> = {
  art_carvalho: EscudoGlyph,
  art_lamina: LaminaGlyph,
  art_arco: ArcoGlyph,
  art_adagas: AdagasGlyph,
  art_anel: AnelGlyph,
  art_corcel: CorcelGlyph,
  art_coroa: CoroaGlyph,
  art_tomo: TomoGlyph,
  art_amuleto: AmuletoGlyph,
  art_estandarte: EstandarteGlyph,
  spl_aurarunica: AuraRunicaGlyph,
  spl_raio: RaioGlyph,
  spl_transfusao: TransfusaoGlyph,
  spl_nevoa: NevoaGlyph,
  // A Muralha de Gelo invoca a Estrutura: é a MESMA peça, então é o mesmo
  // glifo. Ver a nota em `CardGlyph.tsx`.
  spl_muralha: EstruturaGlyph,
  spl_passos: PassosGlyph,
  spl_meteoro: MeteoroGlyph,
  spl_bencao: BencaoGlyph,
  spl_raizes: RaizesGlyph,
  spl_furia: FuriaGlyph,
  spl_reforcos: ReforcosGlyph,
};

/** Devolve sempre um glifo — id desconhecido cai no de reserva. */
export function glifoDaCarta(cardId: string): React.FC<GlyphProps> {
  return GLIFOS_POR_CARTA[cardId] ?? CartaDesconhecidaGlyph;
}
