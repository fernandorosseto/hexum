/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UnitLayer } from './UnitLayer';
import { useGameStore } from '../store/gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import { setRng, resetRng } from 'shared/src/rng';

/**
 * A COREOGRAFIA FICA LIGADA AQUI DE PROPÓSITO.
 *
 * O jogo está com `ANIMACOES_LIGADAS = false` enquanto a animação é
 * redesenhada (ver `art/motion.ts`), mas estes testes são a rede que impede a
 * volta do bug mais caro do projeto — a animação sendo dona do estado de jogo.
 * Apagá-los junto com a animação seria perder a rede exatamente quando ela vai
 * ser mais necessária: na hora de religar. Então o módulo entra mockado.
 */
vi.mock('../art/motion', async (original) => ({
  ...(await original<typeof import('../art/motion')>()),
  ANIMACOES_LIGADAS: true,
}));


/**
 * A CADEIA INTEIRA: ataque → store → desenho.
 *
 * Os testes anteriores cobriam as duas metades separadamente (o wrapper
 * preenche `dyingUnits`; a camada desenha `dyingUnits`) e os dois passavam
 * enquanto a sonda no navegador não via corpo nenhum. Este fecha o meio.
 */
describe('o corpo aparece na tela depois de um ataque de verdade', () => {
  const desenha = () => render(
    <svg>
      <UnitLayer />
    </svg>,
  );

  beforeEach(() => {
    setRng(() => 0.999);
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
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
      efeitoAtivo: null, selectedHex: null, selectedCard: null,
      isTimerRunning: false, clockSince: null,
    });
  });

  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); resetRng(); });

  it('logo depois do golpe os dois ainda estão desenhados', () => {
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(4);

    useGameStore.getState().attemptAttack('cav', 'alvo');

    // Simulação é imediata (`boardUnits` sem o morto, `dyingUnits` já com hp 0),
    // mas no DOM o badge segura o HP anterior até o golpe encostar na peça.
    expect(useGameStore.getState().boardUnits['alvo']).toBeUndefined();
    expect(useGameStore.getState().dyingUnits['alvo']?.hp).toBe(0);
    const duranteGolpe = desenha();
    expect(duranteGolpe.container.querySelectorAll('[data-unit-id]').length).toBe(4);
    expect(duranteGolpe.container.querySelector('[data-marca="vida"]')).toBeTruthy();

    vi.advanceTimersByTime(100);
    const noImpacto = desenha();
    expect(noImpacto.container.querySelectorAll('[data-unit-id]').length).toBe(4);
    expect(noImpacto.container.textContent).toContain('0');
  });

  it('continua desenhado no meio da animação, e some no fim', () => {
    useGameStore.getState().attemptAttack('cav', 'alvo');

    vi.advanceTimersByTime(300);
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(4);

    vi.runAllTimers();
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(3);
  });
});
