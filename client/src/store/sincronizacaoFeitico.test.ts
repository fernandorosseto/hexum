/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';
import { DURACAO } from '../art/motion';
import { ATRASO_IMPACTO_CONJURACAO } from '../art/efeitoMap';
import { useGameStore } from './gameStore';

vi.mock('../art/motion', async (original) => ({
  ...(await original<typeof import('../art/motion')>()),
  ANIMACOES_LIGADAS: true,
}));

describe('sincronização: o feitiço chega ANTES da animação de dano na peça', () => {
  beforeEach(() => {
    setRng(() => 0.999);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    vi.useFakeTimers();
    const base = makeState([
      makeUnit({ id: 'alq', playerId: 'p1', unitClass: 'Alquimista', position: hex(0, 0) }),
      makeUnit({ id: 'alvo1', playerId: 'p2', unitClass: 'Cavaleiro', hp: 6, maxHp: 6, position: hex(1, 0) }),
      makeUnit({ id: 'alvo2', playerId: 'p2', unitClass: 'Lanceiro', hp: 5, maxHp: 5, position: hex(2, 0) }),
      makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
      makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
    ]);
    useGameStore.setState({
      ...base,
      players: {
        ...base.players,
        p1: { ...base.players.p1, hand: ['spl_raio', 'spl_meteoro'], mana: 9 },
      },
      isPvP: false, myRole: null, isVsAI: false, sandboxMode: false,
      actionSeq: 0, isResolving: false, isAiThinking: false,
      dyingUnits: {}, animatingUnits: {}, impactosVisuais: {}, efeitoAtivo: null,
      isTimerRunning: false, clockSince: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    resetRng();
  });

  it('Cadeia de Relâmpagos: o raio desce primeiro e o dano visual só dispara no contato', () => {
    useGameStore.getState().attemptPlayCard('spl_raio', hex(1, 0));

    // t = 0: raio está descendo nas duas casas, mas nenhuma peça piscou/recuou ainda.
    const t0 = useGameStore.getState();
    expect(t0.efeitoAtivo?.desenho).toEqual({ tipo: 'conjuracao', variante: 'raio' });
    expect(t0.efeitoAtivo?.alvos).toHaveLength(2);
    expect(t0.animatingUnits).toEqual({});
    expect(t0.impactosVisuais['alvo1']?.atingido).toBe(false);
    expect(t0.impactosVisuais['alvo2']?.atingido).toBe(false);

    // Logo antes do contato: ainda sem animação de dano.
    const atraso = DURACAO.feitico * ATRASO_IMPACTO_CONJURACAO.raio!;
    vi.advanceTimersByTime(atraso - 10);
    expect(useGameStore.getState().animatingUnits).toEqual({});
    expect(useGameStore.getState().impactosVisuais['alvo1']?.atingido).toBe(false);

    // No instante do contato: Lampejo, Baque, recuo e `-N` disparam juntos.
    vi.advanceTimersByTime(15);
    const noImpacto = useGameStore.getState();
    expect(noImpacto.animatingUnits['alvo1']).toBe('damaged');
    expect(noImpacto.animatingUnits['alvo2']).toBe('damaged');
    expect(noImpacto.impactosVisuais['alvo1']?.atingido).toBe(true);
    expect(noImpacto.impactosVisuais['alvo2']?.atingido).toBe(true);

    vi.runAllTimers();
    const fim = useGameStore.getState();
    expect(fim.efeitoAtivo).toBeNull();
    expect(fim.animatingUnits).toEqual({});
    expect(fim.impactosVisuais).toEqual({});
    expect(fim.isResolving).toBe(false);
  });

  it('Meteoro: cai primeiro e só dispara o dano visual quando toca o chão', () => {
    useGameStore.getState().attemptPlayCard('spl_meteoro', hex(1, 0));

    const t0 = useGameStore.getState();
    expect(t0.efeitoAtivo?.desenho).toEqual({ tipo: 'conjuracao', variante: 'queda' });
    expect(t0.animatingUnits).toEqual({});
    expect(t0.impactosVisuais['alvo1']?.atingido).toBe(false);

    const atraso = DURACAO.feitico * ATRASO_IMPACTO_CONJURACAO.queda!;
    vi.advanceTimersByTime(atraso - 10);
    expect(useGameStore.getState().animatingUnits).toEqual({});

    vi.advanceTimersByTime(15);
    expect(useGameStore.getState().animatingUnits['alvo1']).toBe('damaged');
    expect(useGameStore.getState().impactosVisuais['alvo1']?.atingido).toBe(true);

    vi.runAllTimers();
    expect(useGameStore.getState().efeitoAtivo).toBeNull();
    expect(useGameStore.getState().impactosVisuais).toEqual({});
  });

  it('Ataque do Alquimista: a queda usa duração sincronizada com o instante do impacto', () => {
    useGameStore.getState().attemptAttack('alq', 'alvo1');

    const t0 = useGameStore.getState();
    expect(t0.efeitoAtivo?.desenho).toEqual({ tipo: 'conjuracao', variante: 'queda' });
    expect(t0.efeitoAtivo?.duracaoMs).toBeCloseTo(DURACAO.golpe * 1.45, 5);
    expect(t0.animatingUnits).toEqual({});

    // Quando a queda toca a peça (0.8 * golpe), o impacto abre e a onda ainda continua viva.
    vi.advanceTimersByTime(DURACAO.golpe * 0.8 + 1);
    const noImpacto = useGameStore.getState();
    expect(noImpacto.animatingUnits['alvo1']).toBe('damaged');
    expect(noImpacto.impactosVisuais['alvo1']?.atingido).toBe(true);
    expect(noImpacto.efeitoAtivo).not.toBeNull();

    vi.runAllTimers();
    expect(useGameStore.getState().efeitoAtivo).toBeNull();
    expect(useGameStore.getState().impactosVisuais).toEqual({});
  });
});
