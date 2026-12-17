import { describe, it, expect } from 'vitest';
import { hexToPixel, generateHexMap, HEX_SIZE, projetar, orientacaoParaCaixa } from './HexUtils';

describe('HexUtils (Motor de Projeção Visual)', () => {
  
  it('hexToPixel deve ancorar o centro do tabuleiro (0,0) na Coordenada Pixel (0,0)', () => {
    const point = hexToPixel({ q: 0, r: 0, s: 0 });
    expect(point.x).toBe(0);
    expect(point.y).toBe(0);
  });

  it('de TOPO CHATO, Q=1 R=0 anda 1,5 raio no eixo X e meia fileira no Y', () => {
    const p = projetar({ q: 1, r: 0, s: -1 }, 'topoChato');
    expect(p.x).toBeCloseTo(HEX_SIZE * 3 / 2);
    expect(p.y).toBeCloseTo(HEX_SIZE * Math.sqrt(3) / 2);
  });

  it('de BICO PARA CIMA, Q=1 R=0 anda √3 raio estritamente no eixo X', () => {
    const p = projetar({ q: 1, r: 0, s: -1 }, 'bicoParaCima');
    expect(p.x).toBeCloseTo(HEX_SIZE * Math.sqrt(3));
    expect(p.y).toBeCloseTo(0);
  });

  it('cada orientação é a TRANSPOSTA da outra — é o mesmo tabuleiro girado', () => {
    for (const h of generateHexMap(3)) {
      const deitada = projetar(h, 'bicoParaCima');
      const emPe = projetar(h, 'topoChato');
      // Girar 30° troca os papéis dos eixos: o que era largura vira altura.
      expect(Math.hypot(emPe.x, emPe.y)).toBeCloseTo(Math.hypot(deitada.x, deitada.y));
    }
  });

  it('a grade em pé é MAIS ALTA do que larga, e a deitada o contrário', () => {
    const medir = (o: 'topoChato' | 'bicoParaCima') => {
      const pts = generateHexMap(3).map(h => projetar(h, o));
      return {
        largura: Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x)),
        altura: Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y)),
      };
    };
    const emPe = medir('topoChato');
    const deitada = medir('bicoParaCima');
    expect(emPe.altura).toBeGreaterThan(emPe.largura);
    expect(deitada.largura).toBeGreaterThan(deitada.altura);
    // E uma é exatamente a transposta da outra.
    expect(emPe.largura).toBeCloseTo(deitada.altura);
    expect(emPe.altura).toBeCloseTo(deitada.largura);
  });

  it('a orientação sai da FORMA da caixa, não de um ponto de corte', () => {
    // É a conta de qual das duas encosta mais tarde na borda que limita.
    expect(orientacaoParaCaixa(374, 548)).toBe('topoChato');    // celular em pé
    expect(orientacaoParaCaixa(1120, 544)).toBe('bicoParaCima'); // desktop
    expect(orientacaoParaCaixa(780, 1140)).toBe('topoChato');    // tablet em pé
    // Caixa quadrada: empate, e o desempate é a deitada — a de sempre.
    expect(orientacaoParaCaixa(600, 600)).toBe('bicoParaCima');
    // Caixa degenerada não derruba nada.
    expect(orientacaoParaCaixa(0, 0)).toBe('bicoParaCima');
  });

  it('`hexToPixel` segue a orientação em uso, e é ela que o tabuleiro desenha', () => {
    // O módulo guarda UMA orientação, trocada só pelo `HexMap`, que é quem
    // mede a caixa. Sem isso cada componente teria a sua, e peça e casa
    // sairiam de lugares diferentes.
    const h = { q: 2, r: -1, s: -1 };
    const atual = hexToPixel(h);
    expect([projetar(h, 'topoChato'), projetar(h, 'bicoParaCima')]).toContainEqual(atual);
  });

  it('generateHexMap com Raio GDD 4 deve gerar a Arena perfeitamente com 61 blocos de combate', () => {
    const hexMap = generateHexMap(4);
    
    // Formula da malha hexagonal centrada: 1 + 3 * radius * (radius + 1)
    // R4 -> 1 + 3 * 4 * 5 = 1 + 60 = 61
    expect(hexMap.length).toBe(61);
    
    // Centro obrigatoriamente existe
    const originExists = hexMap.find(h => h.q === 0 && h.r === 0 && h.s === 0);
    expect(originExists).toBeDefined();

    // Uma peça na borda exata do extremo esquerdo "Q = -4" deve existir
    const edgeExists = hexMap.find(h => h.q === -4 && h.r === 0);
    expect(edgeExists).toBeDefined();

    // Uma coordenada fora dos Muros da Arena (Raio 5) deve ser bloqueada
    const outOfBounds = hexMap.find(h => h.q === 5 && h.r === 0);
    expect(outOfBounds).toBeUndefined();
  });
});
