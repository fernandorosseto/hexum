import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import {
  caminhoDoAroEntalhado, aroEhEntalhado, angulosDosDentes, naGradeDeAngulos,
  DENTES_DO_ARO, ALTURA_DO_DENTE,
} from './aro';
import { AroEntalhado } from './AroEntalhado';
import { GLIFOS_POR_CLASSE } from './glyphMap';
import { UnitGlyph } from './UnitGlyph';
import { TAMANHOS } from '../../scripts/folhaDeContato.mjs';

/**
 * O ARO E AS PEÇAS — fase 7.4.
 *
 * O que estes testes guardam é a mesma regra de sempre: **sinal é forma, não
 * cor**. A 7.3 aplicou isso ao tabuleiro; aqui vale para a peça, nas duas
 * pontas — quem é o DONO (o aro) e qual é a CLASSE (o glifo).
 *
 * O que eles NÃO sabem julgar é se o desenho está bom. Isso é `npm run arte`,
 * a folha de contato, e o veredito é do olho. O que dá para automatizar é o
 * que já custou caro uma vez: detalhe que depende de cor para existir.
 */

/** Tira comentários, para a varredura de fonte ver só código. */
function semComentarios(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

/** Só os pontos de verdade: os de `M`/`L` e o destino de cada arco `A`. */
function pontosDoCaminho(d: string): Array<[number, number]> {
  const par = /(?:[ML]|A [\d.]+ [\d.]+ 0 0 1) (-?[\d.]+) (-?[\d.]+)/g;
  return [...d.matchAll(par)].map((m) => [Number(m[1]), Number(m[2])] as [number, number]);
}

describe('o aro diz o dono por forma', () => {
  it('o p1 é liso e o p2 é entalhado — e é a ÚNICA pergunta sobre dono', () => {
    expect(aroEhEntalhado('p1')).toBe(false);
    expect(aroEhEntalhado('p2')).toBe(true);
  });

  it('são seis dentes, um por direção do hexágono, na grade de ângulos', () => {
    const angulos = angulosDosDentes();
    expect(angulos).toHaveLength(DENTES_DO_ARO);
    expect(DENTES_DO_ARO).toBe(6);
    for (const a of angulos) {
      expect(naGradeDeAngulos(a), `dente fora da grade: ${a}°`).toBe(true);
    }
  });

  it('a medalha continua REDONDA: o vão entre dentes é arco, não reta', () => {
    // Esta é a correção que a folha de contato cobrou. Com retas entre as seis
    // pontas o olho fecha a figura em hexágono, e o p2 deixava de ser a mesma
    // peça do p1 — virava peça de outro formato.
    const d = caminhoDoAroEntalhado(100);
    const arcos = [...d.matchAll(/A 100 100 /g)];
    expect(arcos).toHaveLength(DENTES_DO_ARO);
    expect(d.trim().endsWith('Z')).toBe(true);
  });

  it('o dente só cresce para FORA, e pouco', () => {
    const raio = 100;
    const distancias = pontosDoCaminho(caminhoDoAroEntalhado(raio)).map(
      ([x, y]) => Math.hypot(x, y),
    );
    // Nada entra para dentro do aro liso — senão o disco de esmalte vazaria.
    expect(Math.min(...distancias)).toBeGreaterThanOrEqual(raio - 0.5);
    // E a ponta é a altura declarada, não um espinho.
    expect(Math.max(...distancias)).toBeCloseTo(raio * (1 + ALTURA_DO_DENTE), 1);
    // Acima de ~0,15 o olho fecha as seis pontas em hexágono (medido).
    expect(ALTURA_DO_DENTE).toBeLessThan(0.15);
  });

  it('o componente desenha caminho, não polígono, e se identifica', () => {
    const { container } = render(
      <svg><AroEntalhado raio={50} cor="currentColor" espessura={4} /></svg>,
    );
    const aro = container.querySelector('[data-aro="entalhado"]')!;
    expect(aro.tagName.toLowerCase()).toBe('path');
    expect(aro.getAttribute('fill')).toBe('none');
  });

  it('a diferença entre p1 e p2 SOBREVIVE a tirar a cor', () => {
    // A prova real: apagadas todas as cores dos dois lados, ainda tem que
    // sobrar diferença. Enquanto o dono morava só no esmalte, não sobrava —
    // em escala de cinza as duas peças eram a mesma.
    const semCor = (html: string) =>
      html.replace(/(stroke|fill|color)="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, '');

    const p1 = render(<svg><circle r={50} /></svg>).container.innerHTML;
    const p2 = render(
      <svg><circle r={50} /><AroEntalhado raio={50} cor="x" espessura={4} /></svg>,
    ).container.innerHTML;
    expect(semCor(p1)).not.toBe(semCor(p2));
  });
});

describe('o entalhe do glifo é BURACO, não mancha escura', () => {
  it('nenhum glifo pinta detalhe por cima — o vazio é `fillRule`', () => {
    // A lição mais cara da folha de contato: enquanto as frestas do elmo e as
    // juntas da muralha eram `fill="#000" opacity=.6` POR CIMA, elas existiam
    // só enquanto houvesse cor. No teste de silhueta — e para quem imprime, e
    // para quem não enxerga matiz — o elmo virava uma pá chapada.
    for (const classe of Object.keys(GLIFOS_POR_CLASSE)) {
      const { container } = render(<UnitGlyph unitClass={classe} />);
      const comOpacidade = [...container.querySelectorAll('[fill-opacity],[stroke-opacity]')];
      expect(comOpacidade.map((e) => e.tagName), `${classe} ainda tem mancha`).toEqual([]);
    }
  });

  it('as classes com vazio interno declaram `fillRule` de verdade', () => {
    for (const classe of ['Cavaleiro', 'Estrutura', 'Rei']) {
      const { container } = render(<UnitGlyph unitClass={classe} />);
      const furado = container.querySelector('[fill-rule="evenodd"]');
      expect(furado, `${classe} perdeu o buraco`).not.toBeNull();
    }
  });

  it('cada classe tem uma silhueta PRÓPRIA — nenhuma repete o caminho de outra', () => {
    // Não julga se o desenho é bom; cobra que duas classes não sejam o MESMO
    // desenho. Já aconteceu: o Lanceiro era a flecha do Arqueiro em tamanho
    // maior, e com a cor fora as duas eram a mesma peça.
    const assinaturas = new Map<string, string>();
    for (const classe of Object.keys(GLIFOS_POR_CLASSE)) {
      if (classe === 'Mago') continue; // apelido de Alquimista, de propósito
      const { container } = render(<UnitGlyph unitClass={classe} />);
      const forma = [...container.querySelectorAll('path,circle,polygon')]
        .map((e) => e.getAttribute('d') ?? e.outerHTML)
        .join('|');
      const dono = assinaturas.get(forma);
      expect(dono, `${classe} desenha o mesmo que ${dono}`).toBeUndefined();
      assinaturas.set(forma, classe);
    }
  });
});

describe('a folha de contato (`npm run arte`)', () => {
  it('cobre os três tamanhos de `Design_Visual.md` §11', () => {
    expect(TAMANHOS).toEqual([96, 32, 20]);
  });

  it('lê os glifos do CÓDIGO, não de uma segunda cópia do desenho', async () => {
    // O valor da folha é ser o mesmo desenho do jogo. No dia em que ela
    // guardar a própria cópia dos caminhos, ela passa a mentir exatamente
    // quando mais importa: logo depois de alguém mexer num glifo.
    const fonte = Object.values(
      import.meta.glob('../../scripts/folhaDeContato.mjs', {
        query: '?raw', import: 'default', eager: true,
      }),
    )[0] as string;
    const codigo = semComentarios(fonte);
    expect(codigo).toContain("ssrLoadModule('/src/art/glyphMap.ts')");
    expect(codigo.match(/\bd="M/g) ?? []).toEqual([]);
  });
});
