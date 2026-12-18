import { describe, it, expect } from 'vitest';
import { hexToPixel, generateHexMap, HEX_SIZE, GRADE_LARGURA, GRADE_ALTURA } from './HexUtils';
import { TOPO_CHATO } from '../art/tokens';

describe('HexUtils (Motor de Projeção Visual)', () => {
  
  it('hexToPixel deve ancorar o centro do tabuleiro (0,0) na Coordenada Pixel (0,0)', () => {
    const point = hexToPixel({ q: 0, r: 0, s: 0 });
    expect(point.x).toBe(0);
    expect(point.y).toBe(0);
  });

  it('de TOPO CHATO, Q=1 R=0 anda 1,5 raio no eixo X e meia fileira no Y', () => {
    const p = hexToPixel({ q: 1, r: 0, s: -1 });
    expect(p.x).toBeCloseTo(HEX_SIZE * 3 / 2);
    expect(p.y).toBeCloseTo(HEX_SIZE * Math.sqrt(3) / 2);
  });

  it('há UMA projeção, e o giro que a desenha é o do topo chato', () => {
    // Houve uma versão com duas, escolhidas pela forma da caixa. Hoje o
    // tabuleiro tem a MESMA forma em toda tela, e esta é a rede: quem voltar
    // a girar a grade por tamanho de tela derruba este teste.
    expect(TOPO_CHATO).toBe(0);
    // De bico para cima, Q=1 R=0 andaria √3 raio só no X, e o Y ficaria em
    // zero. Não é o que esta projeção faz.
    const p = hexToPixel({ q: 1, r: 0, s: -1 });
    expect(p.y).not.toBeCloseTo(0);
  });

  it('a grade é MAIS ALTA do que larga — é o que o celular aproveita', () => {
    const pts = generateHexMap(3).map(hexToPixel);
    const largura = Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x));
    const altura = Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y));
    expect(altura).toBeGreaterThan(largura);
    // E mede o que a conta diz: a grade inteira é `GRADE_LARGURA` por
    // `GRADE_ALTURA` lados (11 por 12,12 no raio 3). Isto aqui é de CENTRO a
    // centro, então falta uma casa inteira na largura (meia de cada ponta) e
    // √3 lados na altura — a casa de topo chato tem 2 de largura por √3 de
    // altura.
    expect(largura).toBeCloseTo((GRADE_LARGURA - 2) * HEX_SIZE);
    expect(altura).toBeCloseTo((GRADE_ALTURA - Math.sqrt(3)) * HEX_SIZE);
    // De centro a centro a razão é exatamente 2/√3 — a mesma casa girada.
    expect(altura / largura).toBeCloseTo(2 / Math.sqrt(3), 6);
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
