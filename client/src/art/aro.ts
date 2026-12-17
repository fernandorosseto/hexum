import { ANGULOS } from './tokens';

/**
 * O ARO DA MEDALHA — quem é o dono, dito por FORMA.
 *
 * A peça do p1 e a do p2 são o MESMO desenho recolorido (é o que `currentColor`
 * compra). Isso resolve arte, e deixa um buraco: tirada a cor — daltonismo,
 * escala de cinza, impressão em preto — as duas peças ficam idênticas. A regra
 * da §4 do CLAUDE.md vale aqui como vale no tabuleiro: **sinal é forma**.
 *
 * Então o aro do p2 é ENTALHADO: seis dentes curtos, um por direção do
 * hexágono, no mesmo ângulo das pontas do tile. O do p1 é liso. A diferença
 * está no CONTORNO da peça, que é o que sobrevive a qualquer redução — a
 * 20px já não se contam os dentes, mas "rim serrilhado" contra "rim liso"
 * ainda se lê.
 *
 * Por que dente para FORA e não traço no aro: traço tracejado já quer dizer
 * outra coisa neste jogo — `TRACEJADO_INVOCACAO` em `art/sinal.ts` é "casa de
 * invocação". Dois significados no mesmo discriminador é como se chega a nove
 * cores de sinal.
 */

/** Um por direção do hexágono. Mudar isto muda a leitura, não o estilo. */
export const DENTES_DO_ARO = 6;

/**
 * Altura do dente, em fração do raio.
 *
 * Duas medições, em sentidos opostos. Começou em 0,12 com base de 11° e a
 * folha de contato mostrou o preço: seis pontas largas ligadas por arcos
 * curtos o olho fecha em HEXÁGONO, e o p2 deixava de ser a mesma peça. Caiu
 * para 0,075 — e aí o TABULEIRO desmentiu a folha: a peça tem uma aura de
 * identificação borrada em 74/90 do HEX_SIZE, e um dente que chega a 75,25
 * nasce dentro do borrão. Na folha estava nítido; no jogo era um halo
 * trêmulo.
 *
 * 0,11 com base estreita resolve os dois: a ponta sai em 77,7, três unidades
 * além da aura, e o vão entre dentes continua com 45° de arco contra 15° de
 * dente — redondo com dentes, não hexágono. É o mesmo gênero de erro que a
 * §4 do CLAUDE.md registra sobre medir no motor e não no cliente: bancada e
 * jogo medem coisas diferentes, e as duas contam.
 */
export const ALTURA_DO_DENTE = 0.11;

/** Meia-largura da base do dente, em graus. */
export const BASE_DO_DENTE = 7.5;

function polar(raio: number, graus: number): string {
  const rad = (Math.PI / 180) * graus;
  return `${(raio * Math.cos(rad)).toFixed(2)} ${(raio * Math.sin(rad)).toFixed(2)}`;
}

/**
 * O caminho do aro entalhado: um CÍRCULO com seis dentes, não um polígono.
 *
 * A primeira versão era polígono-estrela, e seis pontas ligadas por retas
 * viram um HEXÁGONO — o p2 deixava de ser "a mesma peça com o aro entalhado"
 * e virava uma peça de outro formato. A folha de contato pegou isso no
 * primeiro render. Aqui os vãos entre os dentes são ARCOS de raio `raio`, que
 * é o mesmo do aro liso: a medalha continua redonda e os dentes são
 * acréscimo, não troca de silhueta.
 */
export function caminhoDoAroEntalhado(
  raio: number,
  dentes = DENTES_DO_ARO,
  altura = ALTURA_DO_DENTE,
  base = BASE_DO_DENTE,
): string {
  const passo = 360 / dentes;
  const inicio = -30 + base; // −30 = o mesmo ângulo de partida do hexágono
  const partes = [`M ${polar(raio, inicio)}`];
  for (let i = 1; i <= dentes; i++) {
    const ponta = -30 + i * passo;
    partes.push(`A ${raio} ${raio} 0 0 1 ${polar(raio, ponta - base)}`);
    partes.push(`L ${polar(raio * (1 + altura), ponta)}`);
    partes.push(`L ${polar(raio, ponta + base)}`);
  }
  return `${partes.join(' ')} Z`;
}

/**
 * O aro é entalhado para o p2 e liso para o p1. Uma pergunta só, num lugar só —
 * a mesma disciplina de `esmalteDe`: ninguém mais compara `playerId` com `'p2'`
 * para decidir aparência.
 */
export function aroEhEntalhado(playerId: string): boolean {
  return playerId !== 'p1';
}

/** Os ângulos das pontas, para o teste cobrar que estão na grade. */
export function angulosDosDentes(dentes = DENTES_DO_ARO): number[] {
  const passo = 360 / dentes;
  return Array.from({ length: dentes }, (_, i) => (i * passo - 30 + 360) % 360);
}

/** Verdadeiro se o ângulo está na grade de 30° (`ANGULOS` é o módulo 180). */
export function naGradeDeAngulos(graus: number): boolean {
  return (ANGULOS as readonly number[]).includes(((graus % 180) + 180) % 180);
}
