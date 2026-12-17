/** @vitest-environment jsdom */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useGameStore } from './gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { EFEITO_DE_ATAQUE, EFEITO_DE_CARTA } from '../art/efeitoMap';

// A animação entra ligada: é dela que este arquivo trata.
vi.mock('../art/motion', async (original) => ({
  ...(await original<typeof import('../art/motion')>()),
  ANIMACOES_LIGADAS: true,
}));

/**
 * O CAMINHO DO PvP DESENHA O MESMO QUE O CAMINHO LOCAL.
 *
 * `triggerRemoteVfx` repete, na tela de quem recebe, o efeito da jogada que o
 * adversário publicou — e até esta fase ele fazia isso com a SUA PRÓPRIA
 * cópia da cadeia de oito `if (unitClass === …)` e com o seu próprio mapa de
 * feitiços, escrito como nomes de campo em texto. Duas cópias do mesmo
 * mapeamento, a §3.2 do `CLAUDE.md`: quem trocasse a animação de uma classe
 * no caminho local e esquecesse aqui teria duas animações para a mesma peça,
 * uma para quem joga e outra para quem assiste.
 *
 * Estes testes trancam o contrário: os dois caminhos leem o MESMO mapa.
 */
describe('o efeito que chega pelo PvP', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.setState({
      ...makeState([
        makeUnit({ id: 'arq', playerId: 'p2', unitClass: 'Arqueiro', position: hex(0, 2) }),
        makeUnit({ id: 'alvo', playerId: 'p1', unitClass: 'Lanceiro', position: hex(0, 0) }),
        makeUnit({ id: 'k1', playerId: 'p1', unitClass: 'Rei', position: hex(3, -3) }),
        makeUnit({ id: 'k2', playerId: 'p2', unitClass: 'Rei', position: hex(-3, 3) }),
      ]),
      isPvP: true, myRole: 'p1', sandboxMode: false,
      actionSeq: 0, isResolving: false, dyingUnits: {}, animatingUnits: {},
      efeitoAtivo: null, selectedHex: null, selectedCard: null,
      isTimerRunning: false, clockSince: null,
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  const vfx = (v: Parameters<ReturnType<typeof useGameStore.getState>['triggerRemoteVfx']>[0]) =>
    useGameStore.getState().triggerRemoteVfx(v);

  it('o ataque remoto desenha o traço da CLASSE, pelo mesmo mapa', () => {
    vfx({ type: 'ATTACK', sourceId: 'arq', targetId: 'alvo', timestamp: 1 });
    const efeito = useGameStore.getState().efeitoAtivo;
    expect(efeito?.desenho).toEqual(EFEITO_DE_ATAQUE.Arqueiro);
    expect(efeito?.autorId).toBe('arq');
    expect(efeito?.alvos).toEqual([hex(0, 0)]);
  });

  it('o feitiço remoto desenha pelo mesmo mapa de cartas', () => {
    vfx({ type: 'SPELL', abilityId: 'spl_bencao', targetPos: hex(0, 0), timestamp: 2 });
    expect(useGameStore.getState().efeitoAtivo?.desenho).toEqual(EFEITO_DE_CARTA.spl_bencao);
  });

  it('a Muralha remota cobre as sete casas, como a local', () => {
    vfx({ type: 'SPELL', abilityId: 'spl_muralha', targetPos: hex(0, 0), timestamp: 3 });
    expect(useGameStore.getState().efeitoAtivo?.alvos).toHaveLength(7);
  });

  it('o elo da transfusão remota tem as duas pontas', () => {
    vfx({
      type: 'SPELL', abilityId: 'spl_transfusao', sourceId: 'k2',
      sourcePos: hex(-3, 3), targetPos: hex(0, 0), timestamp: 4,
    });
    const efeito = useGameStore.getState().efeitoAtivo;
    expect(efeito?.de).toEqual(hex(0, 0));
    expect(efeito?.alvos).toEqual([hex(-3, 3)]);
  });

  it('a carta sem efeito na casa não acende nada, e não trava a tela', () => {
    // `spl_reforcos` só mexe na mão de quem conjurou.
    vfx({ type: 'SPELL', abilityId: 'spl_reforcos', targetPos: hex(0, 0), timestamp: 5 });
    expect(useGameStore.getState().efeitoAtivo).toBeNull();
  });

  it('o efeito remoto se apaga sozinho, e nada de jogo muda no caminho', () => {
    const antes = JSON.stringify(useGameStore.getState().boardUnits);
    vfx({ type: 'ATTACK', sourceId: 'arq', targetId: 'alvo', timestamp: 6 });
    vi.runAllTimers();
    expect(useGameStore.getState().efeitoAtivo).toBeNull();
    expect(useGameStore.getState().animatingUnits).toEqual({});
    // APRESENTAÇÃO: o estado vem pelo snapshot, não daqui.
    expect(JSON.stringify(useGameStore.getState().boardUnits)).toBe(antes);
  });
});
