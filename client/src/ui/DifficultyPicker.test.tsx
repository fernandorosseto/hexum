/** @vitest-environment jsdom */
import { render, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MainMenu } from './MainMenu';
import { useGameStore, AI_DIFFICULTY } from '../store/gameStore';
import { translations } from './translations';

/**
 * O nível da IA precisa ser ESCOLHA, não constante.
 *
 * `AI_DIFFICULTY` tinha os três níveis desde a calibragem por medição,
 * `setDifficulty` existia no store e até entrava no `persist` — mas nenhum
 * componente chamava, e o valor inicial era `'dificil'`. Resultado: todo
 * jogador pegava profundidade 4 na primeira partida. Na verificação de
 * navegador, contra um p1 que só passa a vez, a IA varria o tabuleiro e vencia
 * por morte do Rei no turno 5.
 */

vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../firebase/auth', () => ({ logout: async () => {} }));

beforeEach(() => {
  useGameStore.setState({ difficulty: 'normal', language: 'pt' });
});

const abreMenu = () => render(<MainMenu />);

describe('seletor de dificuldade', () => {
  it('o padrão é normal, não o nível mais difícil', () => {
    expect(useGameStore.getState().difficulty).toBe('normal');
  });

  it('mostra os três níveis como escolha única', () => {
    const { getAllByRole } = abreMenu();
    const opcoes = getAllByRole('radio');
    expect(opcoes).toHaveLength(3);
    expect(opcoes.filter(o => o.getAttribute('aria-checked') === 'true')).toHaveLength(1);
  });

  it('clicar troca o nível no store', () => {
    const { getByText } = abreMenu();

    fireEvent.click(getByText(translations.pt.diffEasy));
    expect(useGameStore.getState().difficulty).toBe('facil');

    fireEvent.click(getByText(translations.pt.diffHard));
    expect(useGameStore.getState().difficulty).toBe('dificil');
  });

  it('o nível escolhido é o que fica marcado', () => {
    act(() => { useGameStore.setState({ difficulty: 'dificil' }); });
    const { getByText } = abreMenu();

    const marcado = getByText(translations.pt.diffHard).closest('button');
    expect(marcado?.getAttribute('aria-checked')).toBe('true');
    expect(getByText(translations.pt.diffEasy).closest('button')?.getAttribute('aria-checked')).toBe('false');
  });

  it('explica o que cada nível significa, no idioma da sessão', () => {
    const { getByText, rerender } = abreMenu();
    expect(getByText(translations.pt.diffNormalHint)).toBeTruthy();

    act(() => { useGameStore.setState({ language: 'en' }); });
    rerender(<MainMenu />);
    expect(getByText(translations.en.diffNormalHint)).toBeTruthy();
  });

  it('cada nível do seletor tem orçamento de busca de verdade', () => {
    // Guarda contra nível que aparece na UI e não existe na calibragem.
    for (const id of ['facil', 'normal', 'dificil'] as const) {
      expect(AI_DIFFICULTY[id]).toBeDefined();
      expect(AI_DIFFICULTY[id].maxDepth).toBeGreaterThan(0);
    }
    // e a ordem precisa ser crescente, senão o rótulo mente
    expect(AI_DIFFICULTY.facil.maxDepth).toBeLessThan(AI_DIFFICULTY.normal.maxDepth);
    expect(AI_DIFFICULTY.normal.maxDepth).toBeLessThan(AI_DIFFICULTY.dificil.maxDepth);
  });
});
