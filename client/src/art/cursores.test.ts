/** @vitest-environment jsdom */
import { describe, it, expect } from 'vitest';
import { ANGULOS, BICO_PARA_CIMA, GIRO_DO_TABULEIRO, LATAO, PEDRA, pontosHexagono } from './tokens';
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

  /**
   * O selo do cursor BLOQUEADO diz "nesta CASA não", e por isso é o único
   * hexágono do `art/` que segue a orientação do tabuleiro em vez do padrão
   * da marca. Se o tabuleiro um dia virar, o cursor vira junto — e cravar o
   * giro aqui, em vez de ler `GIRO_DO_TABULEIRO`, é o defeito que este teste
   * pega: um selo apontando para um lado sobre uma casa apontando para
   * outro.
   */
  describe('o selo do cursor bloqueado acompanha a CASA, não a marca', () => {
    const selo = () => {
      const svg = construirCursores().bloqueado.svg;
      return /<polygon points="([^"]+)"/.exec(svg)![1];
    };

    it('é o hexágono da grade, lido do token e não cravado', () => {
      expect(selo()).toBe(pontosHexagono(9, GIRO_DO_TABULEIRO));
      // E não é o da marca: as duas orientações são o mesmo hexágono girado
      // 30°, então confundi-las não quebra nada — só fica torto.
      expect(selo()).not.toBe(pontosHexagono(9, BICO_PARA_CIMA));
    });

    it('as arestas continuam na família de ângulos do jogo', () => {
      for (const a of angulosDasArestas(selo())) {
        expect(ANGULOS).toContain(a as (typeof ANGULOS)[number]);
      }
    });

    it('o corte é transposto junto, e fica DENTRO do selo', () => {
      const svg = construirCursores().bloqueado.svg;
      const m = /<line x1="(-?[\d.]+)" y1="(-?[\d.]+)" x2="(-?[\d.]+)" y2="(-?[\d.]+)"/.exec(svg)!;
      const [x1, y1, x2, y2] = m.slice(1).map(Number);
      // Simétrico em torno do centro do selo.
      expect(x1).toBeCloseTo(-x2, 6);
      expect(y1).toBeCloseTo(-y2, 6);
      // Raio 7,5 contra 9 do selo: a ponta para 1,5 aquém do vértice, como
      // parava na versão deitada.
      expect(Math.hypot(x2, y2)).toBeCloseTo(7.5, 1);
      // E corre numa direção de VÉRTICE da orientação em uso — é o que faz o
      // corte sair de ponta a ponta em vez de cruzar uma aresta no meio.
      const grau = Math.round((Math.atan2(y2, x2) * 180) / Math.PI);
      expect((grau - GIRO_DO_TABULEIRO) % 60).toBe(0);
      // Das três direções de vértice do topo chato (0°, 60°, 120°), a
      // horizontal é a única que lê como PROIBIÇÃO a 28px: nas outras duas o
      // selo vira letra. É a barra da placa de "entrada proibida".
      expect(Math.abs(grau) % 180).toBe(0);
    });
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
