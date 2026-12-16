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
        validMoves={movimentos}
        validAttacks={alvos}
        validSpawns={[casas[25]]}
        chargePathHexes={[]}
        handleHexClick={() => {}}
      />
      <UnitLayer validAttacks={alvos} validSpawns={[casas[25]]} />
    </svg>,
  );

  beforeEach(() => {
    useGameStore.setState({
      ...makeState(pecas),
      dyingUnits: {},
      animatingUnits: {},
      activeThrust: null,
      selectedHex: casas[0],
      selectedCard: null,
    });
  });

  afterEach(cleanup);

  it('as 14 peças desenham todas', () => {
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(14);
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

  it('o realce de sinal vai POR CIMA da face, sem substituí-la', () => {
    // Era o contrário: o realce trocava o `fill` do tile, então casa realçada
    // perdia a superfície e o tabuleiro ficava com buracos de cor.
    const { container } = desenha();
    const grupos = [...container.querySelectorAll('g[transform^="translate"]')];
    const comRealce = grupos.filter(g =>
      [...g.querySelectorAll('polygon')].some(p => (p.getAttribute('class') ?? '').includes('stroke-')),
    );
    expect(comRealce.length).toBeGreaterThan(0);
    comRealce.forEach(g => {
      const temFace = [...g.querySelectorAll('polygon')]
        .some(p => p.getAttribute('fill')?.includes('tile-face'));
      expect(temFace).toBe(true);
    });
  });

  it('badges de atributo e buffs aparecem com o tabuleiro cheio', () => {
    const { container } = desenha();
    expect(container.textContent).toContain('♥');
    expect(container.textContent).toContain('⚔');
  });

  it('a peça ganha a sombra de apoio, na luz do alto à esquerda', () => {
    const { container } = desenha();
    const peca = container.querySelector('[data-unit-id]') as SVGElement | null;
    expect(peca?.style.filter).toContain('drop-shadow(3px 4px 8px');
  });
});
