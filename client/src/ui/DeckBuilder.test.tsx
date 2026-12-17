/** @vitest-environment jsdom */
import { render, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { DeckBuilder } from './DeckBuilder';
import { useGameStore } from '../store/gameStore';
import { esquecerDeck, carregarDeck } from '../store/deckStorage';
import { DEFAULT_RECIPE, DECK_RULES, deckProblems, HERO_POOL } from 'shared';
import { translations } from './translations';

const t = translations.pt;

beforeEach(() => {
  esquecerDeck();
  useGameStore.setState({ language: 'pt', deck: DEFAULT_RECIPE, currentView: 'DECK' });
});

const botaoSalvar = (c: ReturnType<typeof render>) =>
  c.getByText(t.deckSaveAndBack).closest('button')!;

describe('construtor de baralho', () => {
  it('abre com o baralho atual montado, e ele é jogável', () => {
    const c = render(<DeckBuilder />);

    expect(c.getByText(`${DECK_RULES.heroSlots} / ${DECK_RULES.heroSlots}`)).toBeTruthy();
    expect((botaoSalvar(c) as HTMLButtonElement).disabled).toBe(false);
  });

  it('não deixa salvar baralho incompleto — e diz o que falta', () => {
    const c = render(<DeckBuilder />);
    // El Cid vem em par: um clique leva a 2 cópias para 0 (o ciclo dá a volta).
    fireEvent.click(c.getByText('El Cid'));

    expect((botaoSalvar(c) as HTMLButtonElement).disabled).toBe(true);
    expect(c.getByText(/Heróis: 10 de 12/)).toBeTruthy();
  });

  it('o clique cicla 0 → 1 → 2 → 0, sem passar do limite de cópias', () => {
    const c = render(<DeckBuilder />);
    // A carta é um `role="button"`, não um `<button>`: dentro de um botão só
    // cabe conteúdo de frase, e a carta tem janela, faixa e rodapé.
    const peca = () => c.getByText('Hanzo').closest('[role="button"]')!;
    const copias = () => peca().textContent?.match(/×(\d)/)?.[1] ?? '0';

    // Hanzo está fora do baralho padrão.
    expect(peca().getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(peca());
    expect(copias()).toBe('1');
    fireEvent.click(peca());
    expect(copias()).toBe('2');
    // Terceiro clique zera em vez de criar a terceira cópia.
    fireEvent.click(peca());
    expect(peca().getAttribute('aria-pressed')).toBe('false');
  });

  it('salvar grava o baralho e ele sobrevive à sessão', () => {
    const c = render(<DeckBuilder />);
    fireEvent.click(c.getByText('Hanzo'));          // 13 heróis
    fireEvent.click(c.getByText('El Cid'));         // tira o par: 11
    fireEvent.click(c.getByText('Hanzo'));          // 12 de novo
    expect((botaoSalvar(c) as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(botaoSalvar(c));

    const salvo = useGameStore.getState().deck;
    expect(salvo.heroes.filter(h => h === 'hero_hanzo')).toHaveLength(2);
    expect(salvo.heroes).not.toContain('hero_elcid');
    expect(carregarDeck()).toEqual(salvo);
    expect(useGameStore.getState().currentView).toBe('MENU');
  });

  it('o botão de padrão devolve exatamente o baralho padrão', () => {
    const c = render(<DeckBuilder />);
    fireEvent.click(c.getByText('Hanzo'));
    fireEvent.click(c.getByText(t.deckDefault));
    fireEvent.click(botaoSalvar(c));

    expect(useGameStore.getState().deck.heroes).toEqual(DEFAULT_RECIPE.heroes);
  });

  it('nenhum Rei é oferecido: Rei entra em campo, não no baralho', () => {
    const c = render(<DeckBuilder />);
    const reis = HERO_POOL.filter(h => h.unitId === 'unit_rei');

    expect(reis.length).toBeGreaterThan(0);
    for (const rei of reis) expect(c.queryByText(rei.name.pt)).toBeNull();
  });

  it('baralho construído entra na partida — é ele que o motor recebe', () => {
    const c = render(<DeckBuilder />);
    fireEvent.click(c.getByText('Hanzo'));
    fireEvent.click(c.getByText('El Cid'));
    fireEvent.click(c.getByText('Hanzo'));
    fireEvent.click(botaoSalvar(c));

    useGameStore.getState().setCurrentView('PLAY');
    const p1 = useGameStore.getState().players.p1;

    expect([...p1.hand, ...p1.deck]).not.toContain('hero_elcid');
    expect(p1.deckRecipe).toEqual(useGameStore.getState().deck);
    // A IA fica com o padrão: adversário de régua fixa.
    expect(useGameStore.getState().players.p2.deckRecipe).toEqual(DEFAULT_RECIPE);
  });
});

describe('o baralho salvo não pode quebrar o jogo', () => {
  it('lixo no armazenamento cai no padrão em vez de derrubar', () => {
    localStorage.setItem('hexum-deck-v1', 'isto não é json');
    expect(carregarDeck()).toEqual(DEFAULT_RECIPE);
  });

  it('baralho que ficou ilegal cai no padrão', () => {
    const ilegal = { ...DEFAULT_RECIPE, heroes: ['hero_elcid'] };
    expect(deckProblems(ilegal).length).toBeGreaterThan(0);

    localStorage.setItem('hexum-deck-v1', JSON.stringify(ilegal));
    expect(carregarDeck()).toEqual(DEFAULT_RECIPE);
  });
});
