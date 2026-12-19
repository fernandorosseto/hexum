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

// ══════════════════════════════════════════════
//  SEMENTE: a mesma partida, nas duas máquinas
// ══════════════════════════════════════════════

/**
 * Gerador semeado (mulberry32). Dada a MESMA semente, devolve a MESMA
 * sequência — em qualquer máquina, em qualquer navegador, em Node.
 *
 * Por que isto existe: no PvP cada cliente resolve a própria jogada. Com
 * `Math.random()` os dois sorteiam coisas diferentes para o mesmo lance, então
 * "verificar a jogada do adversário localmente" seria impossível: o meu
 * redutor procaria Atordoar onde o dele não procou, e os dois estados
 * divergiriam sem ninguém ter trapaceado. A semente compartilhada é o que
 * torna o estado uma FUNÇÃO da sequência de ações — e é por isso que ela é
 * pré-requisito de qualquer verificação, não um detalhe de implementação.
 *
 * mulberry32 e não `Math.random`: 32 bits de estado, período 2^32, passa nos
 * testes de qualidade que importam aqui (uniformidade e independência de
 * sorteios consecutivos) em 10 linhas que dão para ler. Não é
 * criptograficamente seguro, e NÃO PRECISA SER: a semente é revelada no fim do
 * commit-reveal, e quem a tem pode prever a sequência de propósito — a
 * garantia vem do commit, não de o gerador ser imprevisível.
 */
export function mulberry32(semente: number): () => number {
  let estado = semente >>> 0;
  return function proximo(): number {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Texto → semente de 32 bits (FNV-1a).
 *
 * A semente da partida nasce da concatenação das duas sementes dos jogadores
 * (ver o commit-reveal), e isso é texto. Precisa ser a MESMA conta nos dois
 * clientes, então ela mora aqui e não em quem chama.
 *
 * `Math.imul` em vez de `*`: acima de 2^53 a multiplicação em ponto flutuante
 * perde bits baixos, e aí a mesma string daria sementes diferentes conforme o
 * motor de JS.
 */
export function sementeDeTexto(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Roda `fn` com a sequência semeada por `semente`, e devolve o que ela devolve.
 *
 * Restaura a fonte anterior no `finally`, igual a `withoutChance` — aninhar os
 * dois é seguro, e o de dentro ganha.
 */
export function comSemente<T>(semente: number, fn: () => T): T {
  const anterior = impl;
  impl = mulberry32(semente);
  try {
    return fn();
  } finally {
    impl = anterior;
  }
}

/**
 * O ÚNICO Fisher-Yates do projeto, e o único lugar onde embaralhar encosta em
 * `rng()`.
 *
 * Havia três cópias — uma em `gameEngine`, uma em `deckRecipe`, uma dentro de
 * `shuffleOwnDeck` —, e as duas primeiras chamavam `Math.random()` direto. Com
 * isso a montagem da partida ficava de fora de qualquer semente: dois clientes
 * com a MESMA semente ainda recebiam baralhos diferentes, e a verificação
 * local morria na primeira carta comprada.
 *
 * O `Math.min(i, ...)` não é paranoia: `withoutChance` troca `rng` por `() => 1`
 * (é assim que todo `rng() < chance` dá falso), e `Math.floor(1 * (i + 1))` é
 * `i + 1` — um índice FORA do array, que trocaria o último item por
 * `undefined`. Com o teto, `rng() === 1` vira identidade, que é o que
 * "embaralhar sem sorte nenhuma" tem que significar.
 */
export function embaralhar<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
