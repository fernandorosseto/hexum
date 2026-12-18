/** @vitest-environment jsdom */
import { describe, it, expect } from 'vitest';
import { ANGULOS, LATAO, PEDRA } from './tokens';
import {
  PONTOS_PONTEIRA,
  TAMANHO_CURSOR,
  aplicarCursores,
  construirCursores,
  valorCssDoCursor,
  type NomeDeCursor,
} from './cursores';

function angulosDasArestas(points: string): number[] {
  const pts = points.split(' ').map(p => p.split(',').map(Number) as [number, number]);
  const angs = pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const a = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
    return Math.round((((a % 180) + 180) % 180));
  });
  return [...new Set(angs)].sort((a, b) => a - b);
}

describe('cursores personalizados do Hexum', () => {
  it('declara todos os estados esperados com SVG válido, dimensão <= 32px e hotspot dentro da caixa', () => {
    const cursores = construirCursores();
    const esperados: NomeDeCursor[] = [
      'padrao',
      'acao',
      'texto',
      'bloqueado',
      'arrastar',
      'segurando',
      'redimensionar',
    ];
    expect(Object.keys(cursores).sort()).toEqual([...esperados].sort());
    expect(TAMANHO_CURSOR).toBeLessThanOrEqual(32);

    for (const [nome, def] of Object.entries(cursores)) {
      expect(def.svg, nome).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(def.svg, nome).toContain(`width="${TAMANHO_CURSOR}"`);
      expect(def.svg, nome).toContain(`height="${TAMANHO_CURSOR}"`);
      const [x, y] = def.hotspot;
      expect(x, `${nome}.x`).toBeGreaterThanOrEqual(0);
      expect(x, `${nome}.x`).toBeLessThanOrEqual(TAMANHO_CURSOR);
      expect(y, `${nome}.y`).toBeGreaterThanOrEqual(0);
      expect(y, `${nome}.y`).toBeLessThanOrEqual(TAMANHO_CURSOR);

      const css = valorCssDoCursor(def);
      expect(css, nome).toMatch(
        new RegExp(`^url\\("data:image/svg\\+xml,[^"]+"\\) ${x} ${y}, ${def.reserva}$`),
      );
      expect(css, `${nome} não pode ter # cru na data URI`).not.toContain('#');
    }
  });

  it('usa somente cores dos tokens de pedra e latão (nunca cor de jogador nem cor inventada)', () => {
    const permitidas = new Set<string>([
      ...Object.values(PEDRA),
      ...Object.values(LATAO),
    ].map(c => c.toUpperCase()));

    const cursores = construirCursores();
    for (const [nome, def] of Object.entries(cursores)) {
      const hexes = [...def.svg.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m => m[0].toUpperCase());
      expect(hexes.length, `${nome} deve pintar com tokens`).toBeGreaterThan(0);
      for (const hex of hexes) {
        expect(permitidas.has(hex), `${nome} usou cor fora da paleta: ${hex}`).toBe(true);
      }
    }
  });

  it('a ponteira padrão respeita a família de ângulos de 30°/60°/90° do jogo', () => {
    const angs = angulosDasArestas(PONTOS_PONTEIRA);
    for (const a of angs) {
      expect(ANGULOS).toContain(a as (typeof ANGULOS)[number]);
    }
  });

  it('aplicarCursores escreve todas as variáveis --cursor-* no documento', () => {
    aplicarCursores(document);
    const raiz = document.documentElement.style;
    const cursores = construirCursores();
    for (const [nome, def] of Object.entries(cursores)) {
      expect(raiz.getPropertyValue(`--cursor-${nome}`)).toBe(valorCssDoCursor(def));
    }
  });
});
