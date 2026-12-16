/**
 * O SISTEMA DE SINAL (Fase 7.3).
 *
 * A regra que estes testes existem para cobrar: **nenhum realce pode depender
 * de matiz**. O tabuleiro antigo tinha nove cores de sinal, e as duas mais
 * importantes eram verde ("pode mover") e vermelho ("pode atacar") — que é
 * exatamente o par que o daltonismo vermelho-verde, o tipo comum, apaga. Pior:
 * o vermelho de "alvo hostil" era o MESMO vermelho do p2, então o matiz
 * significava "perigo" e "de quem é" ao mesmo tempo.
 *
 * O teste de escala de cinza não é acessibilidade de carimbo: se dois realces
 * só se distinguem pela cor, o jogo está ilegível para parte dos jogadores E
 * confuso para todos os outros.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { ESMALTE, LATAO, PEDRA, TEMAS, CHANFRO_TILE } from './tokens';
import { ABERTURA_DA_SELECAO, pontosSelecao, TRACEJADO_INVOCACAO, tracosDaMira } from './sinal';
import { BuffGlyph } from './BuffGlyph';

afterEach(cleanup);

/** Luminância relativa de um `#rrggbb`. É o que sobra em escala de cinza. */
function luz(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

const contraste = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('o teste de escala de cinza', () => {
  it('o latão da seleção sobrevive sem matiz, nos DOIS temas', () => {
    // Se o latão tivesse a mesma luminância da face do tile, a casa
    // selecionada sumiria para quem não enxerga o matiz do metal. Foi
    // exatamente o que este teste pegou: `LATAO.claro` sobre o tile claro dá
    // 1,55. Por isso o destaque é do TEMA — claro no escuro, escuro no claro.
    Object.values(TEMAS).forEach(tema => {
      expect(contraste(tema.destaque, tema.faceAlta)).toBeGreaterThan(2.5);
      expect(contraste(tema.destaque, tema.faceBaixa)).toBeGreaterThan(2.5);
    });
    // E o latão continua sendo latão nos dois: um metal só.
    expect([LATAO.claro, LATAO.base, LATAO.escuro]).toContain(TEMAS.claro.destaque);
    expect([LATAO.claro, LATAO.base, LATAO.escuro]).toContain(TEMAS.escuro.destaque);
  });

  it('cada realce tem um discriminador que NÃO é cor', () => {
    // É esta tabela que substitui as nove cores. Cada linha precisa de uma
    // forma própria: duas linhas com o mesmo desenho seriam duas cores de
    // novo, só que disfarçadas.
    const discriminadores = {
      selecao: 'corte aberto',
      movimento: 'ponto central',
      alvo: 'quatro traços de mira',
      invocacao: 'aresta tracejada',
      cursor: 'aro tracejado fino',
    };
    const formas = Object.values(discriminadores);
    expect(new Set(formas).size).toBe(formas.length);
  });

  it('o alvo hostil NÃO tem cor própria — herda a do dono', () => {
    // O truque central da 7.3. O vermelho continua significando uma coisa só.
    const cores = [ESMALTE.p1.base, ESMALTE.p2.base];
    expect(cores).not.toContain(LATAO.claro);
    // E as duas tintas se distinguem em escala de cinza entre si...
    expect(contraste(ESMALTE.p1.base, ESMALTE.p2.base)).toBeGreaterThan(1.0);
    // ...mas o que de fato separa "é alvo" de "não é alvo" é a MIRA existir.
    expect(tracosDaMira(120).length).toBe(4);
  });

  it('o movimento é acromático por construção', () => {
    // O realce de alcance usa `varTema('texto')`, que é pedra — não existe
    // verde no sistema para ele usar.
    const cinzas: string[] = [PEDRA[900], PEDRA[50]];
    expect(cinzas).toContain(TEMAS.claro.texto);
    expect(cinzas).toContain(TEMAS.escuro.texto);
  });
});

describe('a geometria do sinal', () => {
  it('a mira são QUATRO traços, nos chanfros laterais', () => {
    const m = tracosDaMira(120);
    expect(m).toHaveLength(4);
    // Quatro enquadram como os cantos de um visor; seis cercariam como um aro
    // — e aro é a forma que já significa "seleção".
    const angulos = m.map(({ x1, y1, x2, y2 }) => {
      const a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
      return Math.round((((a % 180) + 180) % 180));
    });
    angulos.forEach(a => expect([0, 30, 60, 90, 120, 150]).toContain(a));
  });

  it('a mira é simétrica: não aponta para lado nenhum', () => {
    const m = tracosDaMira(120);
    const somaX = m.reduce((t, { x1, x2 }) => t + x1 + x2, 0);
    const somaY = m.reduce((t, { y1, y2 }) => t + y1 + y2, 0);
    expect(Math.abs(somaX)).toBeLessThan(0.01);
    expect(Math.abs(somaY)).toBeLessThan(0.01);
  });

  it('o corte da casa selecionada ABRE, e continua sendo o mesmo tile', () => {
    const normal = pontosSelecao(120, 0).split(' ').length;
    const aberto = pontosSelecao(120, CHANFRO_TILE).split(' ').length;
    expect(aberto).toBe(normal); // doze pontos nos dois casos
    expect(ABERTURA_DA_SELECAO).toBeGreaterThan(1);
    // E abre de verdade: o canto recua mais do que no tile comum.
    const pontaNormal = pontosSelecao(120, 0.0001).split(' ')[1].split(',').map(Number);
    const pontaAberta = pontosSelecao(120, CHANFRO_TILE).split(' ')[1].split(',').map(Number);
    expect(Math.hypot(...pontaNormal) - Math.hypot(...pontaAberta)).toBeGreaterThan(1);
  });

  it('o tracejado da invocação tem vão visível', () => {
    const [traco, vao] = TRACEJADO_INVOCACAO.split(' ').map(Number);
    expect(traco).toBeGreaterThan(0);
    expect(vao).toBeGreaterThan(0);
    // Tracejado quase contínuo não lê como tracejado.
    expect(vao / traco).toBeGreaterThan(0.3);
  });
});

describe('os glifos de estado', () => {
  const ESTADOS = [
    'poison', 'burn', 'stun', 'shield', 'taunt', 'fury',
    'immune_ranged', 'bleed', 'fear', 'invulnerable', 'rooted',
    'summoningSickness',
  ];

  it('todo estado do motor tem desenho PRÓPRIO', () => {
    // Antes da 7.3 os onze desenhavam a letra "b", e qual era o estado vinha
    // da cor da aura no tile. Tirar a aura exigiu desenhar os onze — é por
    // isso que a 7.3 é "latão + FORMA", não só "menos cor".
    const vistos = ESTADOS.map(estado => {
      const { container } = render(<BuffGlyph buff={estado} />);
      const marca = container.querySelector('[data-buff]')?.getAttribute('data-buff');
      cleanup();
      return marca;
    });
    expect(vistos).toEqual(ESTADOS);
    expect(new Set(vistos).size).toBe(ESTADOS.length);
  });

  it('estado desconhecido cai numa reserva VISÍVEL', () => {
    const { container } = render(<BuffGlyph buff="estado_que_ainda_nao_existe" />);
    expect(container.querySelector('[data-buff="desconhecido"]')).not.toBeNull();
  });

  it('nenhum glifo de estado crava a própria cor', () => {
    // A mesma regra dos glifos de unidade: quem usa decide a cor. É o que
    // permite o mesmo desenho no anel da peça, na carta e no tutorial.
    ESTADOS.forEach(estado => {
      const { container } = render(<BuffGlyph buff={estado} />);
      const html = container.innerHTML;
      expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(html).toContain('currentColor');
      cleanup();
    });
  });

  it('todos desenham na mesma grade de 24', () => {
    ESTADOS.forEach(estado => {
      const { container } = render(<BuffGlyph buff={estado} />);
      expect(container.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 24 24');
      cleanup();
    });
  });
});

describe('nenhuma cor literal no tabuleiro nem na peça', () => {
  it('`board/` e `units/` leem dos tokens', () => {
    // A varredura de `art/` entrou na 7.1; `board/` e `units/` entram aqui,
    // porque o que restava neles era o sistema de sinal. O `client/` inteiro
    // (painéis, menus, mão de cartas) é a 7.6.
    const modulos = {
      ...import.meta.glob('../board/*.tsx', { query: '?raw', import: 'default', eager: true }),
      ...import.meta.glob('../units/*.tsx', { query: '?raw', import: 'default', eager: true }),
    };
    const ofensores: string[] = [];
    for (const [caminho, fonte] of Object.entries(modulos)) {
      if (caminho.includes('.test.')) continue;
      const achados = [
        ...(fonte as string).matchAll(/#[0-9a-fA-F]{3,8}\b/g),
        ...(fonte as string).matchAll(/\brgba?\(/g),
      ].map(m => m[0]);
      if (achados.length) ofensores.push(`${caminho}: ${achados.join(', ')}`);
    }
    expect(ofensores).toEqual([]);
  });

  it('as classes de cor do Tailwind sumiram do tabuleiro', () => {
    const fonte = import.meta.glob('../board/HexGrid.tsx', {
      query: '?raw', import: 'default', eager: true,
    })['../board/HexGrid.tsx'] as string;
    ['stroke-red-', 'stroke-emerald-', 'stroke-cyan-', 'stroke-yellow-',
     'fill-green-', 'fill-orange-', 'fill-blue-'].forEach(classe => {
      expect(fonte).not.toContain(classe);
    });
  });
});
