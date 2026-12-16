import { describe, it, expect } from 'vitest';
import {
  DEFAULT_RECIPE, buildDeck, validateRecipe, expectedCardCost, type DeckRecipe,
  deckProblems, recipeFromChoice, DECK_RULES
} from './deckRecipe';
import { createInitialState, expectedCardCostFor, DECK_HEROES } from './gameEngine';
import { CARD_POOL } from './cardPool';

const receita = (over: Partial<DeckRecipe> = {}): DeckRecipe => ({ ...DEFAULT_RECIPE, ...over });

describe('receita de baralho', () => {
  it('o baralho padrão continua o que era: 12 heróis + 4 artefatos + 4 feitiços', () => {
    const deck = buildDeck(DEFAULT_RECIPE);

    expect(deck).toHaveLength(20);
    expect(deck.filter(id => id.startsWith('hero_'))).toHaveLength(12);
    expect(deck.filter(id => id.startsWith('art_'))).toHaveLength(4);
    expect(deck.filter(id => id.startsWith('spl_'))).toHaveLength(4);
    // Multiconjunto exato: as 4 cópias de Lanceiro e as 3 de Arqueiro precisam
    // estar lá como cópias, não como ids distintos.
    expect(deck.filter(id => id.startsWith('hero_')).sort()).toEqual([...DECK_HEROES].sort());
  });

  it('sorteia artefatos e feitiços SEM repetir', () => {
    for (let i = 0; i < 30; i++) {
      const extras = buildDeck(DEFAULT_RECIPE).filter(id => !id.startsWith('hero_'));
      expect(new Set(extras).size).toBe(extras.length);
    }
  });

  it('embaralha: duas montagens da mesma receita não saem na mesma ordem', () => {
    const ordens = new Set(Array.from({ length: 20 }, () => buildDeck(DEFAULT_RECIPE).join(',')));
    expect(ordens.size).toBeGreaterThan(1);
  });
});

describe('receita inválida morre na montagem', () => {
  it('herói que não existe', () => {
    expect(() => buildDeck(receita({ heroes: ['hero_ninguem'] }))).toThrow(/herói desconhecido/);
  });

  it('Rei no baralho — Rei não se invoca', () => {
    expect(() => buildDeck(receita({ heroes: ['hero_balduino'] }))).toThrow(/não se invoca/);
  });

  it('artefato no pote de feitiços e vice-versa', () => {
    expect(() => validateRecipe(receita({ artifactPool: ['spl_raio'] }))).toThrow(/não é artefato/);
    expect(() => validateRecipe(receita({ spellPool: ['art_carvalho'] }))).toThrow(/não é feitiço/);
  });

  it('pede mais cartas do que o pote tem', () => {
    expect(() => validateRecipe(receita({ artifactCount: 99 }))).toThrow(/pote de/);
    expect(() => validateRecipe(receita({ spellCount: 99 }))).toThrow(/pote de/);
  });

  it('baralho vazio — a partida acabaria na primeira compra', () => {
    expect(() => validateRecipe(receita({ heroes: [], artifactCount: 0, spellCount: 0 })))
      .toThrow(/baralho vazio/);
  });
});

describe('custo esperado de carta oculta', () => {
  it('é a média ponderada dos custos do PRÓPRIO baralho', () => {
    const soCaro = CARD_POOL.filter(c => c.type === 'Spell').sort((a, b) => b.manaCost - a.manaCost)[0];
    const soBarato = CARD_POOL.filter(c => c.type === 'Spell').sort((a, b) => a.manaCost - b.manaCost)[0];

    const caro = receita({ heroes: [], artifactCount: 0, spellPool: [soCaro.id], spellCount: 1 });
    const barato = receita({ heroes: [], artifactCount: 0, spellPool: [soBarato.id], spellCount: 1 });

    expect(expectedCardCost(caro)).toBe(soCaro.manaCost);
    expect(expectedCardCost(barato)).toBe(soBarato.manaCost);
    expect(expectedCardCost(caro)).toBeGreaterThan(expectedCardCost(barato));
  });

  it('cada jogador é avaliado pela SUA receita, não pela do oponente', () => {
    const forte = receita({ heroes: ['hero_bacon', 'hero_bacon', 'hero_bacon'], artifactCount: 0, spellCount: 0 });
    const fraco = receita({ heroes: ['hero_elcid', 'hero_elcid', 'hero_elcid'], artifactCount: 0, spellCount: 0 });
    const state = createInitialState({ p1: forte, p2: fraco });

    expect(expectedCardCostFor(state.players.p1)).toBe(expectedCardCost(forte));
    expect(expectedCardCostFor(state.players.p2)).toBe(expectedCardCost(fraco));
    expect(expectedCardCostFor(state.players.p1))
      .not.toBe(expectedCardCostFor(state.players.p2));
  });

  it('estado salvo antes da receita existir cai no baralho padrão, não em zero', () => {
    const antigo = { ...createInitialState().players.p1, deckRecipe: undefined };

    expect(expectedCardCostFor(antigo)).toBe(expectedCardCost(DEFAULT_RECIPE));
    expect(expectedCardCostFor(undefined)).toBe(expectedCardCost(DEFAULT_RECIPE));
  });
});

describe('a receita chega à partida', () => {
  it('cada jogador recebe o baralho que a receita manda', () => {
    const so2Lanceiros = receita({ heroes: ['hero_elcid', 'hero_elcid'], artifactCount: 0, spellCount: 0 });
    const state = createInitialState({ p1: so2Lanceiros });

    const p1 = [...state.players.p1.hand, ...state.players.p1.deck];
    expect(p1).toHaveLength(2);
    expect(p1.every(id => id === 'hero_elcid')).toBe(true);
    // O adversário segue com o padrão: receita é por jogador.
    expect([...state.players.p2.hand, ...state.players.p2.deck]).toHaveLength(20);
  });

  it('sem argumento, nada muda — os dois lados jogam o baralho padrão', () => {
    const state = createInitialState();

    expect(state.players.p1.deckRecipe).toBe(DEFAULT_RECIPE);
    expect(state.players.p2.deckRecipe).toBe(DEFAULT_RECIPE);
  });

  it('a receita sobrevive ao clone — campo novo de PlayerState é fácil de perder', async () => {
    const { cloneGameState } = await import('./gameEngine');
    const state = createInitialState({ p1: receita({ heroes: ['hero_hassan'], artifactCount: 1, spellCount: 1 }) });

    expect(cloneGameState(state).players.p1.deckRecipe).toBe(state.players.p1.deckRecipe);
  });
});

describe('regras de construção de baralho', () => {
  const escolhaValida = () => ({
    heroes: [...DEFAULT_RECIPE.heroes],
    artifacts: DEFAULT_RECIPE.artifactPool.slice(0, 4),
    spells: DEFAULT_RECIPE.spellPool.slice(0, 4)
  });

  it('o baralho padrão é um baralho legal — senão as regras estariam erradas', () => {
    expect(deckProblems(recipeFromChoice(escolhaValida()))).toEqual([]);
  });

  it('baralho construído não sorteia: as 4 escolhidas são as 4 que entram', () => {
    const escolha = escolhaValida();
    const deck = buildDeck(recipeFromChoice(escolha));

    for (const id of [...escolha.artifacts, ...escolha.spells]) {
      expect(deck).toContain(id);
    }
    expect(deck).toHaveLength(20);
  });

  it('acusa heróis a menos e a mais, com o número que falta', () => {
    const faltando = recipeFromChoice({ ...escolhaValida(), heroes: ['hero_elcid'] });
    expect(deckProblems(faltando)).toContainEqual({ code: 'hero_count', have: 1, need: 12 });
  });

  it('acusa artefatos e feitiços de menos', () => {
    const magro = recipeFromChoice({ ...escolhaValida(), artifacts: ['art_lamina'], spells: [] });
    const codigos = deckProblems(magro).map(p => p.code);

    expect(codigos).toContain('artifact_count');
    expect(codigos).toContain('spell_count');
  });

  it('acusa a terceira cópia do mesmo herói, nomeando qual', () => {
    const tresElCid = recipeFromChoice({
      ...escolhaValida(),
      heroes: ['hero_elcid', 'hero_elcid', 'hero_elcid', ...DEFAULT_RECIPE.heroes.slice(0, 9)]
    });

    expect(deckProblems(tresElCid))
      .toContainEqual({ code: 'too_many_copies', id: 'hero_elcid', max: DECK_RULES.maxCopiesPerHero });
  });

  it('duas cópias passam — o baralho padrão tem três pares', () => {
    const copias = new Map<string, number>();
    for (const id of DEFAULT_RECIPE.heroes) copias.set(id, (copias.get(id) ?? 0) + 1);

    expect([...copias.values()].filter(n => n === 2)).toHaveLength(3);
    expect(deckProblems(DEFAULT_RECIPE).filter(p => p.code === 'too_many_copies')).toEqual([]);
  });

  it('baralho legal sempre monta: nenhuma escolha sem problema é recusada por validateRecipe', () => {
    const escolha = escolhaValida();
    expect(deckProblems(recipeFromChoice(escolha))).toEqual([]);
    expect(() => validateRecipe(recipeFromChoice(escolha))).not.toThrow();
  });
});
