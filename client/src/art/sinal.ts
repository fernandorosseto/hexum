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
  // E FICA NA BORDA, não no miolo. Este número já valeu 1,06 (os traços
  // invadiam a vizinha e o tile dela, desenhado depois, pintava por cima) e
  // depois 0,97 (dentro da casa, onde a MEDALHA DA PEÇA os cobria — e alvo é
  // sempre casa ocupada, então a mira some justo quando importa). Os dois
  // eram o mesmo erro: a mira morava na camada do tabuleiro. Desde a 7.14 ela
  // tem camada própria, acima das peças (`board/CamadaDeMira.tsx`), e aí a
  // borda é o lugar certo — é onde a medalha, que é redonda, não chega.
  const AFASTAR = 1.04;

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
