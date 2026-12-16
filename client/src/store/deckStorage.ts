// ============================================================
//  store/deckStorage.ts
//  O baralho que o jogador montou, guardado entre sessões.
// ============================================================
import { DEFAULT_RECIPE, deckProblems, type DeckRecipe } from 'shared';

/**
 * Chave VERSIONADA. Quando as regras de construção mudarem a ponto de um
 * baralho antigo deixar de ser legal, sobe para `-v2` e todo mundo volta ao
 * padrão, em vez de cada jogador descobrir sozinho que o deck dele não monta.
 */
const CHAVE = 'hexum-deck-v1';

/**
 * Todo acesso em try/catch: `localStorage` LANÇA em aba anônima, não devolve
 * `null`. Mesmo tratamento de `firstRun.ts`.
 */
export function carregarDeck(): DeckRecipe {
  try {
    const cru = localStorage.getItem(CHAVE);
    if (!cru) return DEFAULT_RECIPE;

    const salvo = JSON.parse(cru) as DeckRecipe;
    // O baralho salvo pode ter ficado ilegal sem ninguém mexer nele: carta
    // removida numa atualização, limite mudado. Melhor cair no padrão e jogar
    // do que abrir uma partida com baralho impossível.
    if (deckProblems(salvo).length > 0) return DEFAULT_RECIPE;
    return salvo;
  } catch {
    return DEFAULT_RECIPE;
  }
}

export function salvarDeck(recipe: DeckRecipe): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(recipe));
  } catch {
    // Aba anônima ou armazenamento cheio: o baralho vale para esta sessão e
    // não sobrevive ao reload. Perder a preferência é aceitável; travar não.
  }
}

export function esquecerDeck(): void {
  try {
    localStorage.removeItem(CHAVE);
  } catch { /* idem */ }
}
