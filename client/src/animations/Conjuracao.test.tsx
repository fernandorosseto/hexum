/** @vitest-environment jsdom */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { hex } from 'shared/src/testUtils';
import { ESMALTE, PEDRA } from '../art/tokens';
import { useGameStore } from '../store/gameStore';
import { Conjuracao } from './Conjuracao';
import { BrilhoDeBorda } from './BrilhoDeBorda';

afterEach(() => {
  cleanup();
  useGameStore.setState({ efeitoAtivo: null });
});

describe('Conjuracao variante="raio" (modelo clássico em tokens)', () => {
  it('desenha tronco, núcleo branco, 3 ramificações, 2 halos e 3 faíscas pelos tokens', () => {
    const { container } = render(
      <svg>
        <Conjuracao variante="raio" alvo={hex(0, 0)} />
      </svg>,
    );
    const grupo = container.querySelector('[data-efeito="conjuracao"][data-variante="raio"]');
    expect(grupo).toBeTruthy();

    const polylines = [...(grupo?.querySelectorAll('polyline') ?? [])];
    expect(polylines).toHaveLength(5);
    expect(polylines[0].getAttribute('stroke')).toBe(ESMALTE.p1.base);
    expect(polylines[1].getAttribute('stroke')).toBe(PEDRA[50]);

    expect(grupo?.querySelectorAll('circle')).toHaveLength(2);
    expect(grupo?.querySelectorAll('line')).toHaveLength(3);
  });

  it('dois raios simultâneos na cadeia não colidem no id do filtro SVG', () => {
    const { container } = render(
      <svg>
        <Conjuracao variante="raio" alvo={hex(0, 0)} />
        <Conjuracao variante="raio" alvo={hex(1, 0)} />
      </svg>,
    );
    const ids = [...container.querySelectorAll('filter')].map(f => f.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('BrilhoDeBorda (clarão elétrico no perímetro da tela)', () => {
  it('só acende durante conjuracao:raio e nunca captura cliques', () => {
    const { container: parado } = render(<BrilhoDeBorda />);
    expect(parado.querySelector('[data-efeito="brilho-de-borda"]')).toBeNull();

    useGameStore.setState({
      efeitoAtivo: { desenho: { tipo: 'conjuracao', variante: 'queda' }, alvos: [hex(0, 0)] },
    });
    const { container: meteoro } = render(<BrilhoDeBorda />);
    expect(meteoro.querySelector('[data-efeito="brilho-de-borda"]')).toBeNull();

    useGameStore.setState({
      efeitoAtivo: { desenho: { tipo: 'conjuracao', variante: 'raio' }, alvos: [hex(0, 0)] },
    });
    const { container: raio } = render(<BrilhoDeBorda />);
    const camada = raio.querySelector('[data-efeito="brilho-de-borda"]');
    expect(camada).toBeTruthy();
    expect(camada?.className).toContain('pointer-events-none');
    expect(camada?.getAttribute('aria-hidden')).toBe('true');
  });
});
