/** @vitest-environment jsdom */
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { UnitSprite } from './UnitSprite';
import type { Unit } from 'shared';

describe('Integração de Componente React: UnitSprite', () => {
  
  const dummyReiP1: Unit = {
    id: 'u_test_rei',
    playerId: 'p1',
    cardId: 'rei',
    unitClass: 'Rei', // Deve renderizar 👑
    hp: 15,
    maxHp: 15,
    attack: 0,
    buffs: [],
    position: { q: 0, r: 0, s: 0 },
    roundsInField: 0,
    summoningSickness: false,
    canMove: true,
    canAttack: true,
    abilityCooldown: 0
  };

  it('Injeta e exprime Atributos do Tabuleiro no Componente UnitSprite (HP, ATK e Ícone visual)', () => {
    const { container } = render(<UnitSprite unit={dummyReiP1} />);

    // 1. O Rei é desenhado — e perguntamos pelo GLIFO, não pelo meio em que
    //    ele está feito. A pergunta antiga era `querySelector('image')` com o
    //    href contendo "rei": valia enquanto a arte fosse PNG, e quebrou no
    //    dia em que deixou de ser. A marca `data-glifo` sobrevive à troca.
    const glifo = container.querySelector('[data-glifo]');
    expect(glifo).not.toBeNull();
    expect(glifo?.getAttribute('data-glifo')).toBe('Rei');

    // 2. Garante que os badges de barra de vida inferior foram gerados na UI Real
    expect(screen.getByText(/15/)).toBeDefined(); // HP
    expect(screen.getByText(/0/)).toBeDefined();  // ATK
  });

  const dummyInvulnerableUnit: Unit = {
    id: 'u_test_invuln',
    playerId: 'p1',
    cardId: 'c1',
    unitClass: 'Cavaleiro',
    hp: 10,
    maxHp: 10,
    attack: 3,
    buffs: [{ type: 'invulnerable', duration: 2 }],
    position: { q: 0, r: 0, s: 0 },
    roundsInField: 0,
    summoningSickness: false,
    canMove: true,
    canAttack: true,
    abilityCooldown: 0
  };

  it('Renderiza status de buffs premium com caminhos SVG (sem emojis)', () => {
    const { container } = render(<UnitSprite unit={dummyInvulnerableUnit} />);

    // 1. Garante que nenhum emoji genérico (✨) é renderizado como texto no componente
    expect(screen.queryByText('✨')).toBeNull();

    // 2. Garante que os caminhos vetoriais do BuffIcon invulnerável são renderizados dentro da tag SVG
    const svgIcon = container.querySelector('svg[overflow="visible"]');
    expect(svgIcon).not.toBeNull();
    
    // 3. Garante que o círculo base de buffs possui a cor da borda de bronze padrão
    const buffCircle = container.querySelector('circle[stroke="rgba(205, 127, 50, 0.8)"]');
    expect(buffCircle).not.toBeNull();
  });
});
