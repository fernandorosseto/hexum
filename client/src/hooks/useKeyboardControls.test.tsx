/** @vitest-environment jsdom */
import { render, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { useKeyboardControls } from './useKeyboardControls';
import { useGameStore } from '../store/gameStore';
import { makeState, makeUnit, hex } from 'shared/src/testUtils';
import type { HexCoordinates } from 'shared';

/**
 * O contrato do teclado: ele NÃO conhece regra de jogo.
 *
 * Move um cursor e, no Enter, chama o mesmo handler do clique. Um atalho que
 * soubesse o que é movimento legal seria a armadilha do helper de UI que
 * diverge do motor (§3.2) — de novo, e agora num terceiro lugar.
 */

const ativados: HexCoordinates[] = [];
const Sonda: React.FC = () => {
  useKeyboardControls(h => { ativados.push(h); });
  return null;
};

const tecla = (key: string, init: KeyboardEventInit = {}) =>
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init })); });

beforeEach(() => {
  ativados.length = 0;
  const base = makeState([
    makeUnit({ id: 'a', playerId: 'p1', unitClass: 'Cavaleiro', position: hex(0, -2) }),
    makeUnit({ id: 'b', playerId: 'p1', unitClass: 'Arqueiro', position: hex(0, 2) }),
    makeUnit({ id: 'inimigo', playerId: 'p2', position: hex(2, 0) }),
  ]);
  useGameStore.setState({
    ...base,
    currentView: 'PLAY', currentPhase: 'MAIN_PHASE', isPvP: false, myRole: null,
    cursorHex: null, selectedHex: null, selectedCard: null, isResolving: false,
    showShortcutHelp: false, isInspectMode: false, logs: [],
    players: { ...base.players, p1: { ...base.players.p1, hand: ['spl_raio', 'spl_furia'] } },
  });
  render(<Sonda />);
});

describe('atalhos de tabuleiro', () => {
  it('as setas movem o cursor sem mexer no jogo', () => {
    const antes = JSON.stringify(useGameStore.getState().boardUnits);
    tecla('ArrowRight');
    const cursor = useGameStore.getState().cursorHex;
    expect(cursor).not.toBeNull();
    expect(JSON.stringify(useGameStore.getState().boardUnits)).toBe(antes);
    expect(ativados).toHaveLength(0);
  });

  it('Enter age na casa sob o cursor — e é o handler do clique que decide', () => {
    tecla('ArrowRight');
    const cursor = useGameStore.getState().cursorHex!;
    tecla('Enter');
    expect(ativados).toEqual([cursor]);
  });

  it('Tab anda pelas unidades que ainda podem agir', () => {
    tecla('Tab');
    const primeira = useGameStore.getState().selectedHex;
    expect(primeira).toEqual(hex(0, -2)); // a de cima, na ordem de leitura

    tecla('Tab');
    expect(useGameStore.getState().selectedHex).toEqual(hex(0, 2));

    tecla('Tab'); // dá a volta
    expect(useGameStore.getState().selectedHex).toEqual(primeira);
  });

  it('Shift+Tab anda para trás', () => {
    tecla('Tab', { shiftKey: true });
    expect(useGameStore.getState().selectedHex).toEqual(hex(0, 2));
  });

  it('os números escolhem a carta daquela posição, e repetir desmarca', () => {
    tecla('1');
    expect(useGameStore.getState().selectedCard).toBe('spl_raio');
    tecla('2');
    expect(useGameStore.getState().selectedCard).toBe('spl_furia');
    tecla('2');
    expect(useGameStore.getState().selectedCard).toBeNull();
  });

  it('número sem carta naquela posição não faz nada', () => {
    tecla('9');
    expect(useGameStore.getState().selectedCard).toBeNull();
  });

  it('Esc limpa a seleção', () => {
    tecla('1');
    tecla('Tab');
    tecla('Escape');
    const s = useGameStore.getState();
    expect(s.selectedCard).toBeNull();
    expect(s.selectedHex).toBeNull();
  });

  it('? abre e fecha a lista de atalhos', () => {
    tecla('?');
    expect(useGameStore.getState().showShortcutHelp).toBe(true);
    tecla('?');
    expect(useGameStore.getState().showShortcutHelp).toBe(false);
  });

  it('I alterna o modo inspeção', () => {
    tecla('i');
    expect(useGameStore.getState().isInspectMode).toBe(true);
  });

  it('não rouba o teclado de quem está digitando', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true })); });
    expect(useGameStore.getState().selectedCard).toBeNull();
    input.remove();
  });

  it('atalho com Ctrl/Meta é do navegador, não do jogo', () => {
    tecla('1', { ctrlKey: true });
    expect(useGameStore.getState().selectedCard).toBeNull();
  });

  it('com a partida acabada, o teclado para', () => {
    act(() => { useGameStore.setState({ currentPhase: 'GAME_OVER' }); });
    tecla('ArrowRight');
    tecla('Enter');
    expect(useGameStore.getState().cursorHex).toBeNull();
    expect(ativados).toHaveLength(0);
  });

  it('no menu, o teclado não age no tabuleiro', () => {
    act(() => { useGameStore.setState({ currentView: 'MENU' }); });
    tecla('Tab');
    expect(useGameStore.getState().selectedHex).toBeNull();
  });
});
