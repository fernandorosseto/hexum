// ============================================================
//  sementeDaPartida.ts
//  COMMIT-REVEAL: a partida que nenhum dos dois sorteou sozinho
// ============================================================

import { sementeDeTexto } from './rng';

/**
 * Quem sorteia a partida?
 *
 * Hoje o host: `LobbyPage` chama `createInitialState()`, que monta e embaralha
 * os DOIS baralhos, e publica o resultado. Um cliente adulterado refaz esse
 * sorteio até a mão sair boa — e a do adversário sair ruim —, e nada no
 * protocolo nota a diferença, porque um baralho embaralhado é tão plausível
 * quanto qualquer outro. Não é preciso saber programar muito: basta chamar a
 * função de novo.
 *
 * O conserto não é esconder o sorteio, é tirá-lo das mãos de um só. Cada lado
 * sorteia METADE da semente, e a partida sai das duas:
 *
 *   1. O host sorteia `sementeHost` e publica só o seu COMPROMISSO — o
 *      SHA-256 dela. Do hash não se tira a semente, então o guest não aprende
 *      nada; mas o host também não pode mais trocá-la, porque qualquer outra
 *      semente dá outro hash.
 *   2. O guest entra e publica a `sementeGuest` ABERTA. Pode: o host já está
 *      preso ao compromisso dele, então ver a metade do guest não lhe serve de
 *      nada.
 *   3. O host REVELA `sementeHost`. Os dois conferem o hash contra o
 *      compromisso do passo 1 e calculam `sementeDaPartida` — a mesma conta,
 *      na mesma ordem, nos dois clientes.
 *
 * O que isto NÃO resolve, e é honesto dizer: no passo 3 o host pode CALAR. Ele
 * já viu a metade do guest, então sabe que partida sairia, e se não gostar
 * pode simplesmente fechar a aba. Não existe conserto para isso entre dois
 * clientes — quem arbitra abandono é um terceiro, e terceiro é servidor (ver
 * a dívida 1 do CLAUDE.md). O que dá para fazer, e é o que a sala faz, é não
 * deixar isso parecer um bug: sem revelação não há partida, e a sala diz que
 * está esperando o host.
 */

/** Uma semente é texto hex — 16 dígitos, 64 bits de sorteio. */
const DIGITOS_DA_SEMENTE = 16;

/**
 * Sorteia a metade de um jogador.
 *
 * `crypto.getRandomValues` e não `Math.random()`: aqui a imprevisibilidade é o
 * ponto. Se o adversário consegue PREVER a sua metade, ele escolhe a dele para
 * casar — e o commit-reveal, que serve justamente para que nenhum dos dois
 * escolha o resultado, vira teatro.
 */
export function sortearSemente(): string {
  const bytes = new Uint8Array(DIGITOS_DA_SEMENTE / 2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/** A semente tem a forma esperada? (Vem da rede: ninguém promete nada.) */
export function ehSementeValida(semente: unknown): semente is string {
  return typeof semente === 'string'
    && semente.length === DIGITOS_DA_SEMENTE
    && /^[0-9a-f]+$/.test(semente);
}

/** O compromisso tem a forma de um SHA-256 em hex? */
export function ehCompromissoValido(valor: unknown): valor is string {
  return typeof valor === 'string' && /^[0-9a-f]{64}$/.test(valor);
}

function paraHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * O COMPROMISSO de uma semente: SHA-256 em hex.
 *
 * É assíncrono porque `crypto.subtle` é — não dá para fazer SHA-256 síncrono
 * sem embutir uma implementação, e embutir uma implementação de hash para
 * poupar um `await` é o tipo de economia que custa caro depois.
 *
 * SHA-256 e não o FNV de `sementeDeTexto`: FNV tem 32 bits e é fácil de
 * inverter por força bruta (4 bilhões de tentativas é coisa de segundos), então
 * com ele o compromisso não compromete nada — o host acharia outra semente com
 * o mesmo hash e trocaria à vontade. O FNV continua sendo o certo para DERIVAR
 * a semente numérica no passo 3, onde as duas metades já são públicas e
 * ninguém precisa ser surpreendido.
 */
export async function compromissoDe(semente: string): Promise<string> {
  const bytes = new TextEncoder().encode(semente);
  return paraHex(await globalThis.crypto.subtle.digest('SHA-256', bytes));
}

/**
 * A revelação bate com o compromisso?
 *
 * Os DOIS lados conferem. O guest confere porque é ele quem seria enganado; o
 * host confere a própria revelação porque é barato e porque um bug de
 * serialização (semente truncada, maiúscula, com espaço) aparece aqui em vez
 * de virar divergência de estado três turnos adiante.
 */
export async function revelacaoConfere(semente: unknown, compromisso: unknown): Promise<boolean> {
  if (!ehSementeValida(semente) || !ehCompromissoValido(compromisso)) return false;
  return (await compromissoDe(semente)) === compromisso;
}

/**
 * As duas metades → a semente da partida.
 *
 * A ORDEM é fixa (host, depois guest) e faz parte da regra: se cada cliente
 * concatenasse na ordem que preferisse, os dois montariam partidas diferentes —
 * e, pior, o host poderia escolher a ordem que lhe desse a melhor mão depois de
 * ver a metade do guest. A ordem vem do PAPEL, não de quem chamou a função.
 *
 * O separador `:` não é decoração: sem ele, ("ab","cd") e ("abc","d") dariam a
 * mesma semente, e isso é uma colisão que um adversário pode procurar.
 */
export function sementeDaPartida(sementeHost: string, sementeGuest: string): number {
  return sementeDeTexto(`${sementeHost}:${sementeGuest}`);
}
