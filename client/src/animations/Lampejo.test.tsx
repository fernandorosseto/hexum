/** @vitest-environment jsdom */
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { makeUnit, hex } from 'shared/src/testUtils';
import { LATAO, PEDRA } from '../art/tokens';
import { Lampejo } from './Lampejo';
import { DanoFlutuante } from './DanoFlutuante';
import { Baque } from './Baque';
import { UnitSprite } from '../board/UnitSprite';
import { useGameStore } from '../store/gameStore';

afterEach(() => {
  cleanup();
  useGameStore.setState({ impactosVisuais: {} });
});

describe('Lampejo (hit flash branco com silhueta invertida)', () => {
  it('desenha medalha lisa em PEDRA[50] com contorno e glifo escuro para o p1', () => {
    const { container } = render(
      <svg>
        <Lampejo forma="medalha" raio={70} espessura={6} entalhado={false} unitClass="Cavaleiro" glifoLado={86} />
      </svg>,
    );
    const grupo = container.querySelector('[data-efeito="lampejo"]');
    expect(grupo?.getAttribute('data-variante')).toBe('medalha');
    const circulo = grupo?.querySelector('circle');
    expect(circulo?.getAttribute('fill')).toBe(PEDRA[50]);
    expect(circulo?.getAttribute('stroke')).toBe(PEDRA[900]);
    expect(grupo?.querySelector('[data-glifo="Cavaleiro"]')).toBeTruthy();
  });

  it('desenha medalha entalhada em PEDRA[50] com contorno e glifo escuro para o p2', () => {
    const { container } = render(
      <svg>
        <Lampejo forma="medalha" raio={70} espessura={6} entalhado unitClass="Rei" glifoLado={86} />
      </svg>,
    );
    const grupo = container.querySelector('[data-efeito="lampejo"]');
    const caminho = grupo?.querySelector('path');
    expect(caminho?.getAttribute('fill')).toBe(PEDRA[50]);
    expect(caminho?.getAttribute('stroke')).toBe(PEDRA[900]);
    expect(grupo?.querySelector('[data-glifo="Rei"]')).toBeTruthy();
  });

  it('desenha a silhueta da estrutura em PEDRA[50] com contorno escuro', () => {
    const { container } = render(
      <svg>
        <Lampejo forma="estrutura" x={-90} y={-100} size={180} />
      </svg>,
    );
    const grupo = container.querySelector('[data-efeito="lampejo"]');
    expect(grupo?.getAttribute('data-variante')).toBe('estrutura');
    expect(grupo?.querySelectorAll('[data-glifo="Estrutura"]').length).toBe(2);
  });

  it('aparece em UnitSprite ao sofrer dano ou raio, segura HP visual antes do impacto e não borra o badge', () => {
    const cavaleiro = makeUnit({ id: 'c1', playerId: 'p1', unitClass: 'Cavaleiro', hp: 3, maxHp: 6, position: hex(0, 0) });
    const muralha = makeUnit({ id: 'm1', playerId: 'p2', unitClass: 'Estrutura', hp: 2, maxHp: 4, position: hex(1, 0) });

    // Antes do impacto (durante o corte): segura visualmente o HP anterior (6)
    useGameStore.setState({
      impactosVisuais: { c1: { dano: 3, hpAntes: 6, de: hex(1, 0), atingido: false } },
    });
    const { container: antesImpacto } = render(<svg><UnitSprite unit={cavaleiro} /></svg>);
    expect(antesImpacto.querySelector('[data-efeito="lampejo"]')).toBeNull();
    expect(antesImpacto.textContent).toContain('6');

    // No instante do impacto: mostra o HP novo (3), o Lampejo e o recuo direcional fora do badge
    useGameStore.setState({
      impactosVisuais: { c1: { dano: 3, hpAntes: 6, de: hex(1, 0), atingido: true } },
    });
    const { container: noImpacto } = render(<svg><UnitSprite unit={cavaleiro} animation="damaged" /></svg>);
    expect(noImpacto.querySelector('[data-efeito="lampejo"]')?.getAttribute('data-variante')).toBe('medalha');
    expect(noImpacto.textContent).toContain('3');
    expect(noImpacto.querySelector('.animate-baque')).toBeTruthy();

    const { container: muralhaDano } = render(<svg><UnitSprite unit={muralha} animation="damaged" /></svg>);
    expect(muralhaDano.querySelector('[data-efeito="lampejo"]')?.getAttribute('data-variante')).toBe('estrutura');
  });
});

describe('DanoFlutuante e Baque', () => {
  it('renderiza -N com latão e contorno escuro e omite dano <= 0', () => {
    const { container: comDano } = render(<svg><DanoFlutuante alvo={hex(0, 0)} dano={3} /></svg>);
    const texto = comDano.querySelector('[data-efeito="dano-flutuante"] text');
    expect(texto?.textContent).toBe('-3');
    expect(texto?.getAttribute('fill')).toBe(LATAO.claro);
    expect(texto?.getAttribute('stroke')).toBe(PEDRA[900]);

    const { container: semDano } = render(<svg><DanoFlutuante alvo={hex(0, 0)} dano={0} /></svg>);
    expect(semDano.querySelector('[data-efeito="dano-flutuante"]')).toBeNull();
  });

  it('Baque usa o destaque do tema para manter contraste no tabuleiro claro', () => {
    const { container } = render(<svg><Baque alvo={hex(0, 0)} /></svg>);
    const poly = container.querySelector('[data-efeito="baque"] polygon');
    expect(poly?.getAttribute('stroke')).toContain('var(--tema-destaque');
  });
});
