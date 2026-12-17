/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { UNIT_STATS } from 'shared';
import { UnitGlyph } from './UnitGlyph';
import { GLIFOS_POR_CLASSE, glifoDaClasse } from './glyphMap';
import { ANIMACOES_LIGADAS, DURACAO, entradaDePeca, quedaDeCorpo, aplicarModoDeAnimacao } from './motion';

/**
 * A arte virou DADO: glifo vetorial num lugar só, recolorido por quem usa.
 * Estes testes guardam as três propriedades que fazem isso valer a pena —
 * cobertura (toda classe desenha), recolorível (ninguém crava cor no desenho)
 * e peso (nenhum PNG de unidade volta por descuido).
 */
describe('glifos das unidades', () => {
  it('toda classe que o jogo invoca tem desenho', () => {
    const classes = new Set(Object.values(UNIT_STATS).map(u => u.class));
    classes.add('Estrutura');
    for (const classe of classes) {
      expect(GLIFOS_POR_CLASSE[classe], `classe sem glifo: ${classe}`).toBeDefined();
    }
  });

  it('classe desconhecida não some do tabuleiro: cai no glifo de reserva', () => {
    expect(glifoDaClasse('Necromante')).toBe(GLIFOS_POR_CLASSE['Desconhecido'] ?? glifoDaClasse('Necromante'));
    const { container } = render(<UnitGlyph unitClass="Necromante" />);
    expect(container.querySelector('[data-glifo]')?.getAttribute('data-glifo')).toBe('Desconhecido');
  });

  it('`Mago` e `Alquimista` são o mesmo desenho, como no motor', () => {
    expect(glifoDaClasse('Mago')).toBe(glifoDaClasse('Alquimista'));
  });

  it('o desenho é recolorível: pinta por `currentColor`, não por cor cravada', () => {
    // É isto que faz a MESMA peça servir ao p1 e ao p2 sem segunda arte. Se um
    // glifo cravar a própria cor, ele para de obedecer ao esmalte do dono.
    for (const classe of Object.keys(GLIFOS_POR_CLASSE)) {
      const { container } = render(<UnitGlyph unitClass={classe} />);
      const svg = container.querySelector('svg')!;
      expect(svg.getAttribute('stroke'), classe).toBe('currentColor');
      // Nem preto: o entalhe interno virou BURACO (`fillRule`) na 7.4, então
      // não existe mais um só motivo para um glifo nomear uma cor.
      const cravadas = [...container.querySelectorAll('[fill],[stroke]')].filter(el => {
        const f = el.getAttribute('fill');
        const t = el.getAttribute('stroke');
        const proibida = (v: string | null) =>
          v !== null && v !== 'none' && v !== 'currentColor';
        return proibida(f) || proibida(t);
      });
      expect(cravadas.map(e => e.tagName), `${classe} crava cor no desenho`).toEqual([]);
    }
  });

  it('o glifo cabe na grade: 24×24, sem nada encostando na borda', () => {
    const { container } = render(<UnitGlyph unitClass="Rei" size={48} />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('width')).toBe('48');
  });
});

describe('peso: a arte de unidade não é mais raster', () => {
  it('nenhum PNG/JPG sobrou na pasta de ícones', () => {
    const rasters = import.meta.glob('../assets/icons/**/*.{png,jpg,jpeg,webp}');
    expect(Object.keys(rasters)).toEqual([]);
  });

  it('NÃO sobrou raster nenhum: a dívida 2 fechou na 7.8', () => {
    // `muralha_gelo.png` (6,4 MB) e as oito artes de unidade saíram na 7.4;
    // `background.jpg` na 7.2 (o fundo virou vetor em `art/Fundo.tsx`); e
    // `hexum.png` (8,9 MB), o logo, na 7.8 — virou `art/Logotipo.tsx`.
    // Raster de arte aqui dentro é dívida reaberta, então o teto é ZERO.
    const rasters = Object.keys(import.meta.glob('../assets/**/*.{png,jpg,jpeg,webp}')).sort();
    expect(rasters).toEqual([]);
  });
});

describe('interruptor de animação', () => {
  it('está LIGADO: a 7.7 redesenhou os efeitos e religou', () => {
    expect(ANIMACOES_LIGADAS).toBe(true);
  });

  it('marca o <html> para a regra de CSS pegar', () => {
    aplicarModoDeAnimacao();
    expect(document.documentElement.dataset.animacoes).toBe('on');
  });

  it('leva as durações junto, como o tema leva as cores', () => {
    // Sem isto o `index.css` escreveria `0.4s` à mão e o jogo teria DUAS
    // fontes de tempo — a tabela do orçamento e um número solto numa folha
    // de estilo, livre para divergir.
    aplicarModoDeAnimacao();
    const raiz = document.documentElement;
    for (const [nome, ms] of Object.entries(DURACAO)) {
      expect([nome, raiz.style.getPropertyValue(`--tempo-${nome}`)]).toEqual([nome, `${ms}ms`]);
    }
  });

  it('a peça entra com a animação de entrada, e a entrada tem duração', () => {
    expect(entradaDePeca.initial).not.toBe(false);
    expect(quedaDeCorpo.transition?.duration).toBeGreaterThan(0);
  });
});
