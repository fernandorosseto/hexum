// ============================================================
//  firebase/paraFirestore.ts
//  O Firestore recusa `undefined`. O GameState está cheio deles.
// ============================================================

/**
 * Remove as chaves `undefined` antes de publicar.
 *
 * Isto não é higiene: era o defeito que mantinha o PvP quebrado desde sempre.
 * `syncAction` montava `winner: fullState.winner ?? undefined` e o Firestore
 * respondia
 *
 *   Function updateDoc() called with invalid data.
 *   Unsupported field value: undefined (found in field gameState.winner)
 *
 * recusando a escrita INTEIRA. Ou seja: a sala era criada, os dois entravam,
 * e **toda jogada falhava ao subir** — o adversário nunca via nada. O erro
 * aparecia só no console de quem jogava, como um `console.error` entre outros,
 * e nenhum teste unitário o alcançava: jsdom não tem Firestore, e o emulador
 * era testado sem cliente. Só apareceu com `npm run pvp`, com dois navegadores
 * e rede de verdade.
 *
 * Por que recursivo e não um `delete gameState.winner`: `winner` era só o
 * primeiro a estourar. `lastActionVfx` é opcional, `efeitoAtivo` também, e
 * cada campo opcional novo do `GameState` seria outra vez a mesma escrita
 * recusada inteira — um defeito que só aparece quando aquele campo fica
 * indefinido, e portanto tarde. Limpar na saída resolve a classe.
 *
 * Campo que PRECISA ser apagado no servidor não usa `undefined`: usa `null`
 * (que o Firestore aceita) ou `deleteField()`.
 */
export function semIndefinidos<T>(valor: T): T {
  if (valor === null || typeof valor !== 'object') return valor;

  if (Array.isArray(valor)) {
    // `undefined` dentro de array viraria `null` na ida e mudaria o conteúdo
    // sem avisar. O `GameState` não tem array esparso, então isto é só para o
    // defeito aparecer como defeito se um dia tiver.
    return valor.map(item => semIndefinidos(item)) as unknown as T;
  }

  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    if (item === undefined) continue;
    saida[chave] = semIndefinidos(item);
  }
  return saida as T;
}
