/**
 * RECEITA DE BARALHO — o que entra no deck de um jogador.
 *
 * Existe porque o baralho era cravado dentro de `createInitialPlayer`: os dois
 * jogadores recebiam a MESMA lista, montada ali na mão. Isso fecha a porta para
 * tudo que depende de baralho escolhido — progressão single-player, decks
 * diferentes por adversário de campanha, construção de deck, coleção. Carta
 * nova no `CARD_POOL` também não chegava à mesa: entrar no catálogo não é
 * entrar no baralho.
 *
 * A receita é PÚBLICA de propósito. É o que um jogador honesto sabe da mão do
 * adversário: quantas cartas ele tem e de que baralho saíram, nunca quais. É
 * dela que sai `expectedCardCost`, com que a busca avalia carta oculta — e por
 * isso a receita viaja no estado (`PlayerState.deckRecipe`): com decks
 * diferentes, cada lado tem a SUA média, e avaliar a mão do adversário pela
 * média do próprio deck seria erro de avaliação, não aproximação.
 */
import { ARTIFACTS, SPELLS, tryGetUnitCard } from './cardLibrary';
import { findCard, findHero } from './cardPool';

export interface DeckRecipe {
  /** Heróis que o baralho carrega, um id por cópia. */
  heroes: string[];
  /** De onde sortear os artefatos, e quantos. */
  artifactPool: string[];
  artifactCount: number;
  /** De onde sortear os feitiços, e quantos. */
  spellPool: string[];
  spellCount: number;
}

/** Embaralhamento uniforme (Fisher-Yates). Só roda na MONTAGEM da partida. */
function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Recusa receita impossível na MONTAGEM, não no meio da partida.
 *
 * Receita malformada não é erro de regra — é erro de programação de quem
 * montou o baralho (campanha, tela de deck, teste). Por isso `Error` cru e não
 * `RuleError`: não existe tradução útil de "o baralho pede 7 artefatos de um
 * pote de 4" para quem está jogando.
 */
export function validateRecipe(recipe: DeckRecipe): void {
  const { heroes, artifactPool, artifactCount, spellPool, spellCount } = recipe;

  for (const id of heroes) {
    const hero = findHero(id);
    if (!hero) throw new Error(`Receita de baralho: herói desconhecido "${id}"`);
    // O Rei entra em campo por `addInitialUnit`, nunca pelo baralho. Rei na mão
    // seria Rei invocável — e a partida tem exatamente uma condição de vitória.
    if (tryGetUnitCard(hero.unitId)?.unitClass === 'Rei') {
      throw new Error(`Receita de baralho: "${id}" é um Rei e Rei não se invoca`);
    }
  }
  for (const id of artifactPool) {
    if (findCard(id)?.type !== 'Artifact') {
      throw new Error(`Receita de baralho: "${id}" não é artefato`);
    }
  }
  for (const id of spellPool) {
    if (findCard(id)?.type !== 'Spell') {
      throw new Error(`Receita de baralho: "${id}" não é feitiço`);
    }
  }
  if (artifactCount < 0 || artifactCount > artifactPool.length) {
    throw new Error(`Receita de baralho: ${artifactCount} artefatos de um pote de ${artifactPool.length}`);
  }
  if (spellCount < 0 || spellCount > spellPool.length) {
    throw new Error(`Receita de baralho: ${spellCount} feitiços de um pote de ${spellPool.length}`);
  }
  if (heroes.length + artifactCount + spellCount === 0) {
    throw new Error('Receita de baralho: baralho vazio — a partida acabaria na primeira compra');
  }
}

/** Monta e embaralha um baralho a partir da receita. A ORDEM não é pública. */
export function buildDeck(recipe: DeckRecipe): string[] {
  validateRecipe(recipe);
  const deck = [
    ...recipe.heroes,
    ...shuffle(recipe.artifactPool).slice(0, recipe.artifactCount),
    ...shuffle(recipe.spellPool).slice(0, recipe.spellCount)
  ];
  return shuffle(deck);
}

const cacheDeCusto = new WeakMap<DeckRecipe, number>();

/**
 * Custo de mana ESPERADO de uma carta ainda não vista deste baralho.
 *
 * Memorizado por receita: a eval chama isto por carta oculta, em cada nó da
 * busca, e a média é sobre ~20 cartas.
 */
export function expectedCardCost(recipe: DeckRecipe): number {
  const pronto = cacheDeCusto.get(recipe);
  if (pronto !== undefined) return pronto;

  const media = (custos: number[]) =>
    custos.length ? custos.reduce((a, b) => a + b, 0) / custos.length : 0;

  const custoDoHeroi = (id: string) => {
    const unitId = findHero(id)?.unitId;
    return (unitId ? tryGetUnitCard(unitId)?.manaCost : undefined) ?? 0;
  };
  const custoDoPote = (ids: string[]) => media(ids.map(id => findCard(id)?.manaCost ?? 0));

  const total = recipe.heroes.length + recipe.artifactCount + recipe.spellCount;
  const soma =
    media(recipe.heroes.map(custoDoHeroi)) * recipe.heroes.length +
    custoDoPote(recipe.artifactPool) * recipe.artifactCount +
    custoDoPote(recipe.spellPool) * recipe.spellCount;

  const valor = total > 0 ? soma / total : 0;
  cacheDeCusto.set(recipe, valor);
  return valor;
}

/** O baralho padrão: a receita que os dois lados usavam cravada no motor. */
export const DEFAULT_RECIPE: DeckRecipe = {
  heroes: [
    'hero_elcid', 'hero_elcid', 'hero_landsknecht', 'hero_landsknecht', // 4 Lanceiros
    'hero_joana', 'hero_marshall', // 2 Cavaleiros
    'hero_robin', 'hero_nasu', 'hero_robin', // 3 Arqueiros
    'hero_richelieu', // 1 Clérigo
    'hero_bacon', // 1 Alquimista
    'hero_hassan' // 1 Assassino
  ],
  artifactPool: ARTIFACTS.map(a => a.id),
  artifactCount: 4,
  spellPool: SPELLS.map(s => s.id),
  spellCount: 4
};
