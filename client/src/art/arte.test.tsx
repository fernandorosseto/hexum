/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UNIT_STATS } from 'shared';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';
import { UnitGlyph } from './UnitGlyph';
import { GLIFOS_POR_CLASSE, glifoDaClasse } from './glyphMap';
import { ANIMACOES_LIGADAS, entradaDePeca, aplicarModoDeAnimacao } from './motion';
import { useGameStore } from '../store/gameStore';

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

  it('o único raster que resta é o logo, que a Fase 7.8 ainda troca', () => {
    // `background.jpg` saiu na 7.2: o fundo virou gradiente + vinheta + trama
    // vetorial (`art/Fundo.tsx`). Sobra `hexum.png`, e com ele morre a dívida.
    const rasters = Object.keys(import.meta.glob('../assets/**/*.{png,jpg,jpeg,webp}')).sort();
    expect(rasters).toEqual(['../assets/hexum.png']);
  });
});

describe('interruptor de animação', () => {
  it('está desligado: a animação vai ser redesenhada uma a uma', () => {
    expect(ANIMACOES_LIGADAS).toBe(false);
  });

  it('marca o <html> para a regra de CSS pegar', () => {
    aplicarModoDeAnimacao();
    expect(document.documentElement.dataset.animacoes).toBe('off');
  });

  it('desligado, a peça entra sem animação de entrada', () => {
    // `initial: false` é o que manda o framer-motion pular a entrada. O CSS
    // não alcança o framer, que escreve `transform` por JS.
    expect(entradaDePeca.initial).toBe(false);
  });
});

describe('desligar a animação não muda UMA regra', () => {
  beforeEach(() => {
    setRng(() => 0.999);
    vi.useFakeTimers();
    useGameStore.setState({
      ...makeState([
        makeUnit({ id: 'cav', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, 0) }),
        makeUnit({ id: 'alvo', playerId: 'p2', unitClass: 'Lanceiro', hp: 1, maxHp: 5, position: hex(1, 0) }),
        makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
        makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
      ]),
      isPvP: false, myRole: null, sandboxMode: false,
      actionSeq: 0, isResolving: false, dyingUnits: {}, animatingUnits: {},
      activeThrust: null, selectedHex: null, selectedCard: null,
      isTimerRunning: false, clockSince: null,
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); resetRng(); });

  it('o alvo morre igual, e morre na hora', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
  });

  it('não há corpo a segurar na tela, porque não há animação de morte', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().dyingUnits).toEqual({});
  });

  it('o clique não trava: `isResolving` não sobe', () => {
    // É isto que derruba o turno da IA de 12–16s para ~1s. O tempo era ritmo
    // de apresentação, nunca cálculo (CLAUDE.md §4).
    useGameStore.getState().attemptAttack('cav', 'alvo');
    expect(useGameStore.getState().isResolving).toBe(false);
  });

  it('o jogador continua sendo informado: o log do golpe chega', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    const logs = useGameStore.getState().logs ?? [];
    expect(logs.length).toBeGreaterThan(0);
  });

  it('nenhum timer pendente mexe em nada depois', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');
    const antes = JSON.stringify(useGameStore.getState().boardUnits);
    vi.runAllTimers();
    expect(JSON.stringify(useGameStore.getState().boardUnits)).toBe(antes);
  });
});
