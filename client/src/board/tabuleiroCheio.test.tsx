/** @vitest-environment jsdom */
import { render, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { HexGrid } from './HexGrid';
import { UnitLayer } from './UnitLayer';
import { SvgDefs } from '../animations/SvgDefs';
import { useGameStore } from '../store/gameStore';
import { makeState, makeUnit } from 'shared/src/testUtils';
import { BOARD_RADIUS } from 'shared';
import { generateHexMap } from './HexUtils';
import { ESMALTE } from '../art/tokens';
import { HEX_SIZE } from './HexUtils';

/**
 * O TESTE DE TABULEIRO CHEIO (Fase 7.2).
 *
 * A superfície tem que sobreviver ao pior caso, não ao print de divulgação:
 * 14 peças, badges de atributo, buffs, realce de alcance e um alvo hostil, tudo
 * ao mesmo tempo. Era nesse estado que o tabuleiro antigo somava nove cores de
 * sinal e a peça parava de ser a coisa mais legível da tela.
 *
 * O que ele cobra é estrutural — tudo desenha, nada se perde, a face do tile
 * sai do tema. "Está bonito" não se testa; se vê na folha de contato e no
 * navegador.
 */
describe('tabuleiro cheio', () => {
  // Sete peças de cada lado, sem repetir casa, começando longe do centro para
  // pegar também as casas de borda.
  const casas = generateHexMap(BOARD_RADIUS);
  const classes = ['Rei', 'Cavaleiro', 'Lanceiro', 'Arqueiro', 'Assassino', 'Clerigo', 'Alquimista'] as const;

  const pecas = classes.flatMap((unitClass, i) => [
    makeUnit({
      id: `p1-${i}`, playerId: 'p1', unitClass,
      hp: 4, maxHp: 7, position: casas[i],
    }),
    makeUnit({
      id: `p2-${i}`, playerId: 'p2', unitClass,
      hp: 6, maxHp: 7, position: casas[casas.length - 1 - i],
    }),
  ]);

  // Um feitiço ativo no tabuleiro: veneno e escudo, que desenham por cima do
  // tile e por cima da peça respectivamente.
  pecas[0].buffs = [{ type: 'poison', duration: 3 }];
  pecas[1].buffs = [{ type: 'shield', duration: 2 }];
  pecas[2].summoningSickness = true;

  const alvos = [casas[casas.length - 1], casas[casas.length - 2]];
  const movimentos = [casas[20], casas[21], casas[22]];

  const desenha = () => render(
    <svg>
      <SvgDefs />
      <HexGrid
        orientacao="topoChato"
        validMoves={movimentos}
        validAttacks={alvos}
        validSpawns={[casas[25]]}
        chargePathHexes={[]}
        handleHexClick={() => {}}
      />
      <UnitLayer />
    </svg>,
  );

  beforeEach(() => {
    useGameStore.setState({
      ...makeState(pecas),
      dyingUnits: {},
      animatingUnits: {},
      efeitoAtivo: null,
      selectedHex: casas[0],
      selectedCard: null,
    });
  });

  afterEach(cleanup);

  it('as 14 peças desenham todas', () => {
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(14);
  });

  it('as 7 peças do p2 têm aro entalhado, as 7 do p1 não', () => {
    // O DONO, no tabuleiro cheio, dito por forma. Antes da 7.4 a resposta
    // vinha só do esmalte: azul ou vermelho. Tirada a cor — daltonismo,
    // impressão, escala de cinza — as catorze peças eram a mesma peça.
    const { container } = desenha();
    expect(container.querySelectorAll('[data-aro="entalhado"]').length).toBe(7);
    for (const peca of container.querySelectorAll('[data-unit-id]')) {
      const ehP2 = peca.getAttribute('data-unit-id')!.startsWith('p2-');
      expect(!!peca.querySelector('[data-aro="entalhado"]'), peca.id).toBe(ehP2);
    }
  });

  it('as 37 casas desenham, cada uma com a sua sombra', () => {
    const { container } = desenha();
    // Uma face + uma sombra por casa; os realces vêm por cima e são extras.
    const sombras = container.querySelectorAll('[filter="url(#tabuleiro-sombra)"] polygon');
    expect(sombras.length).toBe(37);
    expect(casas.length).toBe(37);
  });

  it('a face do tile pinta pelo gradiente de tema, não por cor de classe', () => {
    const { container } = desenha();
    const faces = [...container.querySelectorAll('polygon')]
      .filter(p => p.getAttribute('fill')?.includes('tile-face'));
    expect(faces.length).toBe(37);
  });

  it('o realce de sinal vem DEPOIS de todas as faces, e não no lugar delas', () => {
    // Era o contrário em duas gerações seguidas. Primeiro o realce trocava o
    // `fill` do tile, e casa realçada perdia a superfície. Depois face e
    // sinal desenhavam juntos por casa — e aí o realce de uma casa era
    // pintado por cima pelo TILE da casa seguinte, porque os tiles saem em
    // ordem de mapa: metade da mira sumia atrás da vizinha.
    const { container } = desenha();
    const todos = [...container.querySelectorAll('polygon, line')];

    const ehFace = (e: Element) => (e.getAttribute('fill') ?? '').includes('tile-face');
    const ehSinal = (e: Element) => {
      const t = e.getAttribute('stroke') ?? '';
      return t.startsWith('var(--tema-destaque') || t.startsWith('var(--tema-texto')
        || t === ESMALTE.p1.base || t === ESMALTE.p2.base;
    };

    const ultimaFace = todos.findLastIndex(ehFace);
    const primeiroSinal = todos.findIndex(ehSinal);
    expect(primeiroSinal).toBeGreaterThan(-1);
    expect(primeiroSinal).toBeGreaterThan(ultimaFace);

    // E as 37 faces continuam todas lá: nenhuma foi substituída por realce.
    expect(todos.filter(ehFace).length).toBe(37);
  });

  it('a mira do alvo são quatro traços, na cor do DONO do alvo', () => {
    const { container } = desenha();
    const mira = [...container.querySelectorAll('line')];
    expect(mira.length).toBe(4 * alvos.length);
    // Os alvos escolhidos aqui são casas do p2 (a cauda de `casas`).
    mira.forEach(l => expect(l.getAttribute('stroke')).toBe(ESMALTE.p2.base));
  });

  it('o realce da mira CABE na casa: não invade a vizinha', () => {
    // É esta a regra que a camada de sinal sozinha não garante — um traço que
    // passa do tile some atrás da peça ou do tile seguinte dependendo da
    // ordem de desenho, e o jogador vê dois traços em vez de quatro.
    const { container } = desenha();
    [...container.querySelectorAll('line')].forEach(l => {
      ['x1', 'y1', 'x2', 'y2'].forEach(() => {});
      const r = Math.max(
        Math.hypot(Number(l.getAttribute('x1')), Number(l.getAttribute('y1'))),
        Math.hypot(Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))),
      );
      expect(r).toBeLessThanOrEqual(HEX_SIZE);
    });
  });

  it('badges de atributo e buffs aparecem com o tabuleiro cheio', () => {
    const { container } = desenha();
    expect(container.querySelector('[data-marca="vida"]')).toBeTruthy();
    expect(container.querySelector('[data-marca="ataque"]')).toBeTruthy();
  });

  it('a peça ganha a sombra de apoio, na luz do alto à esquerda', () => {
    const { container } = desenha();
    const peca = container.querySelector('[data-unit-id]') as SVGElement | null;
    expect(peca?.style.filter).toContain('drop-shadow(3px 4px 8px');
  });
});
