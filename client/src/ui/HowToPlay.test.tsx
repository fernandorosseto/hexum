/** @vitest-environment jsdom */
import { render, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { HowToPlay } from './HowToPlay';
import { useGameStore } from '../store/gameStore';
import { jaViuTutorial, marcarTutorialVisto, esquecerTutorial } from '../store/firstRun';
import { translations } from './translations';

/**
 * Onde o tutorial fica é uma decisão de produto, e está nos dois lugares:
 * abre sozinho na primeira visita (quem chega não tem de onde saber as
 * regras) e fica permanente no menu (quem volta precisa reler). O que estes
 * testes travam é o que torna isso suportável: ele se fecha, lembra que foi
 * fechado, e esse "lembra" não pode derrubar o jogo onde não há armazenamento.
 */

beforeEach(() => {
  esquecerTutorial();
  useGameStore.setState({ language: 'pt', showHowToPlay: true });
});

const t = translations.pt;
const abre = () => render(<HowToPlay />);

describe('Como Jogar', () => {
  it('mostra o primeiro passo ao abrir', () => {
    const { getByText } = abre();
    expect(getByText(t.tut1Title)).toBeTruthy();
    expect(getByText('Passo 1 de 6')).toBeTruthy();
  });

  // `AnimatePresence mode="wait"` só monta o passo novo depois que o anterior
  // termina de sair, então a troca é assíncrona — daí o `findByText`.
  it('avança e volta pelos passos', async () => {
    const { getByText, findByText } = abre();
    fireEvent.click(getByText(t.tutorialNext));
    expect(await findByText(t.tut2Title)).toBeTruthy();
    fireEvent.click(getByText(t.tutorialBack));
    expect(await findByText(t.tut1Title)).toBeTruthy();
  });

  it('as setas também andam, e Esc fecha', () => {
    abre();
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); });
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(useGameStore.getState().showHowToPlay).toBe(false);
  });

  it('pular fecha e marca como visto — tutorial que não se fecha espanta quem já conhece o gênero', () => {
    const { getByText } = abre();
    fireEvent.click(getByText(t.tutorialSkip));
    expect(useGameStore.getState().showHowToPlay).toBe(false);
    expect(jaViuTutorial()).toBe(true);
  });

  it('chegar ao fim também marca como visto', async () => {
    const { getByText, findByText } = abre();
    const titulos = [t.tut2Title, t.tut3Title, t.tut4Title, t.tut5Title, t.tut6Title];
    for (const titulo of titulos) {
      fireEvent.click(getByText(t.tutorialNext));
      expect(await findByText(titulo)).toBeTruthy();
    }
    fireEvent.click(getByText(t.tutorialStart));
    expect(jaViuTutorial()).toBe(true);
    expect(useGameStore.getState().showHowToPlay).toBe(false);
  });

  it('reabrir começa do início, não de onde parou', () => {
    const { getByText, rerender } = abre();
    fireEvent.click(getByText(t.tutorialNext));
    fireEvent.click(getByText(t.tutorialNext));
    act(() => { useGameStore.setState({ showHowToPlay: false }); });
    rerender(<HowToPlay />);
    act(() => { useGameStore.setState({ showHowToPlay: true }); });
    rerender(<HowToPlay />);
    expect(getByText(t.tut1Title)).toBeTruthy();
  });

  it('fechado, não desenha nada', () => {
    act(() => { useGameStore.setState({ showHowToPlay: false }); });
    const { container } = abre();
    expect(container.textContent).toBe('');
  });

  it('segue o idioma da sessão', () => {
    act(() => { useGameStore.setState({ language: 'en' }); });
    const { getByText } = abre();
    expect(getByText(translations.en.tut1Title)).toBeTruthy();
  });
});

describe('a marca de "já viu"', () => {
  it('começa falsa e vira verdadeira', () => {
    expect(jaViuTutorial()).toBe(false);
    marcarTutorialVisto();
    expect(jaViuTutorial()).toBe(true);
  });

  it('mora fora do estado da partida: resetar o jogo não a apaga', () => {
    // O `partialize` guarda só a PARTIDA, de propósito. Se a marca morasse
    // lá, "Nova Batalha" traria o tutorial de volta toda vez.
    marcarTutorialVisto();
    act(() => { useGameStore.getState().resetGame(); });
    expect(jaViuTutorial()).toBe(true);
  });

  it('sem armazenamento, não derruba o jogo — o tutorial só volta a aparecer', () => {
    // Aba anônima e dados de site bloqueados fazem o acessor LANÇAR.
    const real = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() { throw new Error('acesso negado'); },
    });
    expect(() => jaViuTutorial()).not.toThrow();
    expect(jaViuTutorial()).toBe(false);
    expect(() => marcarTutorialVisto()).not.toThrow();
    if (real) Object.defineProperty(window, 'localStorage', real);
  });
});
