/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ARTIFACTS, SPELLS } from 'shared/src/cardLibrary';
import { CardGlyph } from './CardGlyph';
import { GLIFOS_POR_CARTA, glifoDaCarta } from './cardGlyphMap';
import { GLIFOS_POR_CLASSE } from './glyphMap';
import { UnitGlyph } from './UnitGlyph';

/**
 * Feitiço e artefato passaram a ter DESENHO, como as unidades já tinham.
 * Antes da 7.5 a mão mostrava a letra "f" para todo feitiço (`SpellIcon`), a
 * letra "a" para todo artefato (`ArtifactIcon`) e um punhado de emoji —
 * vinte e uma cartas, três desenhos. Estes testes guardam as mesmas três
 * propriedades dos glifos de unidade (cobertura, recolorível, sem repetição)
 * mais a que custou uma folha de contato inteira: o traço não pode engordar
 * a forma.
 */

function caminhosDe(no: HTMLElement): string {
  return [...no.querySelectorAll('path,circle,ellipse,rect,polygon')]
    .map(el => el.getAttribute('d') ?? el.outerHTML)
    .join('|');
}

describe('glifos de carta', () => {
  const cartas = [...ARTIFACTS, ...SPELLS];

  it('toda carta do baralho tem desenho', () => {
    expect(cartas.length).toBe(21);
    for (const carta of cartas) {
      expect(GLIFOS_POR_CARTA[carta.id], `carta sem glifo: ${carta.id}`).toBeDefined();
    }
  });

  it('carta desconhecida não some da mão: cai no glifo de reserva', () => {
    const { container } = render(<CardGlyph cardId="spl_inexistente" />);
    expect(container.querySelector('[data-glifo]')?.getAttribute('data-glifo')).toBe('carta_desconhecida');
  });

  it('`spl_muralha` é a Muralha de propósito: a carta invoca aquela peça', () => {
    // É a ÚNICA repetição permitida, e é informação, não descuido: quem vê a
    // carta já sabe que peça vai nascer dela.
    expect(glifoDaCarta('spl_muralha')).toBe(GLIFOS_POR_CLASSE['Estrutura']);
  });

  it('o desenho é recolorível: nenhuma carta crava cor', () => {
    for (const id of Object.keys(GLIFOS_POR_CARTA)) {
      const { container } = render(<CardGlyph cardId={id} />);
      expect(container.querySelector('svg')!.getAttribute('stroke'), id).toBe('currentColor');
      const cravadas = [...container.querySelectorAll('[fill],[stroke]')].filter(el => {
        const proibida = (v: string | null) => v !== null && v !== 'none' && v !== 'currentColor';
        return proibida(el.getAttribute('fill')) || proibida(el.getAttribute('stroke'));
      });
      expect(cravadas.map(e => e.tagName), `${id} crava cor no desenho`).toEqual([]);
    }
  });

  it('nenhuma carta repete o desenho de outra', () => {
    const vistos = new Map<string, string>();
    for (const id of Object.keys(GLIFOS_POR_CARTA)) {
      if (id === 'spl_muralha') continue; // repetição declarada, testada acima
      const { container } = render(<CardGlyph cardId={id} />);
      const assinatura = caminhosDe(container);
      const gemeo = vistos.get(assinatura);
      expect(gemeo, `${id} e ${gemeo} são a MESMA carta na silhueta`).toBeUndefined();
      vistos.set(assinatura, id);
    }
  });

  it('nenhuma carta repete o desenho de uma UNIDADE', () => {
    // Na mão as duas filas aparecem juntas (é o que a fila de confusão da
    // folha de contato mede), então colisão aqui custa igual.
    const deUnidade = new Map<string, string>();
    for (const classe of Object.keys(GLIFOS_POR_CLASSE)) {
      const { container } = render(<UnitGlyph unitClass={classe} />);
      deUnidade.set(caminhosDe(container), classe);
    }
    for (const id of Object.keys(GLIFOS_POR_CARTA)) {
      if (id === 'spl_muralha') continue;
      const { container } = render(<CardGlyph cardId={id} />);
      const classe = deUnidade.get(caminhosDe(container));
      expect(classe, `${id} desenha a mesma coisa que ${classe}`).toBeUndefined();
    }
  });

  it('o glifo cabe na mesma grade das unidades: 24×24', () => {
    const { container } = render(<CardGlyph cardId="art_lamina" size={48} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('width')).toBe('48');
  });
});

describe('o traço não pode engordar a forma preenchida', () => {
  /**
   * O bug que a folha de contato pegou e nenhum teste pegava: o `<svg>` traz
   * `stroke="currentColor"`, e TODO filho herda. Um `<path fill="currentColor">`
   * sem `stroke="none"` era preenchido E contornado — cada forma engordava
   * cerca de uma unidade da grade de 24 e todo buraco menor que isso FECHAVA.
   * Foi assim que a cruz do Tomo e as pedras do Rei sumiram da folha, e é a
   * mesma mecânica que apaga o `fillRule="evenodd"` da §4 do CLAUDE.md.
   */
  const fontes = import.meta.glob('./{UnitGlyph,CardGlyph,BuffGlyph,Marca}.tsx', {
    query: '?raw', import: 'default', eager: true,
  }) as Record<string, string>;

  it('todo elemento preenchido declara `stroke="none"`', () => {
    expect(Object.keys(fontes).length).toBe(4);
    const faltando: string[] = [];
    for (const [arquivo, fonte] of Object.entries(fontes)) {
      // cada elemento SVG do arquivo, do `<` até o `/>`
      for (const [elemento] of fonte.matchAll(/<(?:path|circle|ellipse|rect|polygon)\b[^>]*\/>/g)) {
        if (!elemento.includes('fill="currentColor"')) continue;
        if (elemento.includes('stroke="none"')) continue;
        faltando.push(`${arquivo}: ${elemento.slice(0, 72)}…`);
      }
    }
    expect(faltando).toEqual([]);
  });
});
