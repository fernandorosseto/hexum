/**
 * Fonte de aleatoriedade do motor, trocável.
 *
 * Existe por causa da busca: `simulateAction` chama os redutores de verdade, e
 * eles sorteiam (medo, conversão, `checkEffectTrigger`, fogo alquímico a 30%).
 * Com `Math.random()` direto, simular a MESMA ação duas vezes dava resultados
 * diferentes — a busca pontuava sorte como certeza e a tabela de transposição
 * guardava, sob a mesma chave, notas de desfechos distintos.
 *
 * Em jogo real nada muda: o padrão é `Math.random`.
 */
let impl: () => number = Math.random;

export function rng(): number {
  return impl();
}

export function setRng(fn: () => number): void {
  impl = fn;
}

export function resetRng(): void {
  impl = Math.random;
}

/**
 * Roda `fn` com os sorteios desligados: todo `rng() < chance` dá falso.
 *
 * É o modo da busca. A IA planeja supondo que nada procará — pessimista e,
 * acima de tudo, CONSISTENTE. Quem aplica a ação de verdade (o store, o teste,
 * o PvP) continua rodando com `Math.random` e sorteia normalmente.
 */
export function withoutChance<T>(fn: () => T): T {
  const anterior = impl;
  impl = () => 1;
  try {
    return fn();
  } finally {
    impl = anterior;
  }
}
