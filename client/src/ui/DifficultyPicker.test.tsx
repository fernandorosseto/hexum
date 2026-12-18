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

/**
 * O MENU TEM QUE CABER, OU ROLAR — e por muito tempo não fazia nem um nem
 * outro.
 *
 * O invólucro era `overflow-hidden` com `h-full flex flex-col justify-center`
 * e 565px de conteúdo mais 64 de folga no alto. Medido numa tela de 360×640,
 * a coluna terminava 62px depois do fim da tela: o "Como jogar" ficava
 * CORTADO e o botão de feedback, fora de alcance — sem barra de rolagem,
 * porque `overflow-hidden` não dá uma. E o copyright, `absolute bottom-4`,
 * ficava a 2px do "Como jogar" numa tela de 390×760.
 *
 * São duas correções, e as duas são de posição: quem rola rola, e o
 * copyright entra no FLUXO no celular — no fluxo não existe encostar.
 */
describe('o menu cabe na tela, e quando não cabe ele rola', () => {
  it('a coluna rola no celular, em vez de cortar o que não coube', () => {
    const { container } = abreMenu();
    const rolante = container.querySelector('.overflow-y-auto');
    expect(rolante).not.toBeNull();
    // E no desktop ela não rola: lá o conteúdo cabe, e uma barra de rolagem
    // numa tela que cabe é ruído.
    expect(rolante!.className).toContain('md:overflow-visible');
  });

  it('quem rola NÃO centra: `justify-center` esconde o topo do que transborda', () => {
    // Com `flex-col justify-center` num contêiner que rola, o que não cabe
    // transborda para CIMA e fica inalcançável — não há como rolar para trás
    // do início. O padrão é `min-h-full` no filho.
    const { container } = abreMenu();
    const rolante = container.querySelector('.overflow-y-auto')!;
    expect(rolante.className).not.toContain('justify-center');
    expect((rolante.firstElementChild as HTMLElement).className).toContain('min-h-full');
  });

  it('o copyright é irmão do menu no celular, e fixo só no desktop', () => {
    const { container } = abreMenu();
    const copy = [...container.querySelectorAll('span,div')]
      .find(e => e.children.length === 0 && /©/.test(e.textContent || ''))!;
    const caixa = copy.closest('div.flex')!;
    expect(caixa.className).toContain('md:fixed');
    // No celular ele não é `absolute` nem `fixed`: é mais um item do fluxo,
    // depois do último botão.
    expect(caixa.className.split(/\s+/)).not.toContain('absolute');
    expect(caixa.className.split(/\s+/)).not.toContain('fixed');
  });
});
