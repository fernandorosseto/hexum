/** @vitest-environment jsdom */
import { render } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { UnitLayer } from './UnitLayer';
import { useGameStore } from '../store/gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';

/**
 * Fiação da camada de corpos no DESENHO.
 *
 * Este é o teste que faltava. `dyingLayer.ts` já estava certo e testado, e o
 * `HexGrid` (os tiles) já o consultava — mas `UnitLayer`, que desenha o
 * personagem, continuava lendo só `boardUnits`. Como o motor tira o morto
 * dali no instante do golpe, o sprite sumia na hora enquanto o corte e o
 * clarão de dano ainda tocavam. Função certa, componente que não a chamava:
 * o mesmo tipo de buraco de duas camadas atrás.
 */
describe('UnitLayer desenha os corpos', () => {
  const vivo = makeUnit({ id: 'vivo', playerId: 'p1', unitClass: 'Cavaleiro', hp: 7, maxHp: 7, position: hex(0, 0) });
  const morto = makeUnit({ id: 'morto', playerId: 'p2', unitClass: 'Lanceiro', hp: 0, maxHp: 5, position: hex(1, 0) });

  const desenha = () => render(
    <svg>
      <UnitLayer />
    </svg>,
  );

  beforeEach(() => {
    useGameStore.setState({
      ...makeState([vivo]),
      dyingUnits: {},
      animatingUnits: {},
      activeThrust: null,
      selectedHex: null,
      selectedCard: null,
    });
  });

  it('sem corpo, desenha só quem está no tabuleiro', () => {
    const { container } = desenha();
    expect(container.querySelectorAll('[data-unit-id]').length).toBe(1);
  });

  it('o corpo continua desenhado depois de sair do tabuleiro', () => {
    useGameStore.setState({ dyingUnits: { morto } });

    const { container } = desenha();

    expect(container.querySelectorAll('[data-unit-id]').length).toBe(2);
    // E com a vida zerada: é o que o tabuleiro mostrava antes da separação.
    // A marca de vida é DESENHO desde a 7.5 (`art/Marca.tsx`): o emoji ♥
    // saía colorido numa fonte e preto em outra, por cima do esmalte.
    expect(container.querySelector('[data-marca="vida"]')).toBeTruthy();
    expect(container.textContent).toContain('0');
  });

  it('o corpo some quando a animação limpa a camada', () => {
    useGameStore.setState({ dyingUnits: { morto } });
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(2);

    useGameStore.setState({ dyingUnits: {} });
    expect(desenha().container.querySelectorAll('[data-unit-id]').length).toBe(1);
  });
});
