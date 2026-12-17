/**
 * O SISTEMA DE SINAL.
 *
 * Nove cores viram UM metal mais a FORMA. Ver `Design_Visual.md` §7.
 *
 * | o que | como |
 * | --- | --- |
 * | seleção | aro de latão, e o corte da casa se ABRE |
 * | alcance de movimento | ponto central + aresta acesa, acromáticos |
 * | alvo | quatro traços de MIRA nos chanfros, na cor do dono do alvo |
 * | invocação | aresta tracejada |
 * | estado | sai do tile, vai para o anel da peça |
 *
 * O truque central é o alvo: ele NÃO ganha cor nova. Era vermelho, e vermelho
 * já era a cor do p2 — "perigo" e "de quem é" disputavam o mesmo matiz. Agora
 * a hostilidade é desenho e a cor continua significando uma coisa só.
 *
 * O teste que importa é o de escala de cinza: realce que some sem matiz não
 * passa (`sinal.test.ts`). Daltonismo vermelho-verde é o tipo comum, e era
 * exatamente o par que o tabuleiro antigo usava para "pode mover" e "pode
 * atacar".
 */
import { BICO_PARA_CIMA, CHANFRO_TILE, pontosHexagonoChanfrado, TOPO_CHATO } from './tokens';

/** Quanto o corte se abre na casa selecionada. */
export const ABERTURA_DA_SELECAO = 2.6;

/** O tracejado da casa de invocação: "ainda não é seu". */
export const TRACEJADO_INVOCACAO = '18 12';

/** O contorno da casa selecionada: o mesmo tile, com o corte aberto. */
export function pontosSelecao(raio: number, corte = CHANFRO_TILE, giro = BICO_PARA_CIMA): string {
  return pontosHexagonoChanfrado(raio, Math.min(corte * ABERTURA_DA_SELECAO, 0.95), giro);
}

export interface Traco { x1: number; y1: number; x2: number; y2: number }

/**
 * A MIRA: quatro traços sobre os chanfros laterais da casa.
 *
 * São os cantos a ±30° e ±150°, não os de cima e de baixo: quatro traços
 * enquadram o alvo como os cantos de um visor, e seis o cercariam como um aro
 * — que é justamente a forma que já significa "seleção".
 *
 * Cada traço corre SOBRE a aresta do chanfro, então continua num dos ângulos
 * permitidos. Fica alongado e empurrado para fora do centro para não disputar
 * espaço com a peça que está na casa.
 */
export function tracosDaMira(raio: number, corte = CHANFRO_TILE, giro = BICO_PARA_CIMA): Traco[] {
  const pts = pontosHexagonoChanfrado(raio, corte, giro)
    .split(' ')
    .map(p => p.split(',').map(Number) as [number, number]);

  // Quais são os quatro cantos "de canto" depende da orientação, porque
  // marcar as duas PONTAS da casa devolveria o aro fechado que já significa
  // "seleção". De bico para cima as pontas ficam em cima e embaixo (índices
  // 2 e 5); de topo chato ficam à esquerda e à direita (índices 0 e 3).
  const CANTOS_LATERAIS = giro === TOPO_CHATO ? [1, 2, 4, 5] : [0, 1, 3, 4];
  const ALONGAR = 3.4;   // o traço passa dos limites do chanfro
  // E fica DENTRO da casa. Empurrar para fora (1,06, na primeira versão) faz
  // o tile da casa vizinha, desenhado depois, pintar por cima: dois dos
  // quatro traços simplesmente sumiam. Visto no navegador.
  const AFASTAR = 0.97;

  return CANTOS_LATERAIS.map(i => {
    const a = pts[2 * i];
    const b = pts[2 * i + 1];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const estica = ([x, y]: [number, number]): [number, number] => [
      (mx + (x - mx) * ALONGAR) * AFASTAR,
      (my + (y - my) * ALONGAR) * AFASTAR,
    ];
    const [x1, y1] = estica(a);
    const [x2, y2] = estica(b);
    return { x1, y1, x2, y2 };
  });
}
