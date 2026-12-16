/**
 * TOKENS VISUAIS — fonte única da aparência do jogo.
 *
 * Regra: nenhum componente inventa cor, raio ou ângulo. Tudo sai daqui (ou do
 * `:root` do `index.css`, que espelha estes mesmos valores para o CSS). Era a
 * falta disso que deixava o jogo com nove cores de sinal e dois pares de cor
 * de jogador ao mesmo tempo (ciano/rosa no sprite, verde/roxo no `--p1-hex`).
 *
 * O documento que explica as escolhas é `Design_Visual.md`.
 */

/** Pedra: a superfície. Só o tabuleiro, os painéis e o texto usam esta escala. */
export const PEDRA = {
  900: '#14181D',
  800: '#1B2027',
  700: '#232A33',
  600: '#2E3742',
  400: '#5C6977',
  300: '#8E9AA8',
  100: '#DDE3EA',
  50: '#F2F5F8',
} as const;

/** Latão: o ÚNICO metal, e o único brilho do jogo. Usado com parcimônia. */
export const LATAO = {
  claro: '#E0B056',
  base: '#C8912F',
  escuro: '#A97C2C',
} as const;

/**
 * Esmalte: a cor de quem é a peça. Duas tintas, e só duas.
 * O jogo inteiro identifica dono por ESTA cor — não por ciano/rosa num lugar e
 * verde/roxo em outro.
 */
export const ESMALTE = {
  p1: { base: '#2E6FA8', claro: '#5FA3D9', escuro: '#1C4568' },
  p2: { base: '#A83A3A', claro: '#D96A5F', escuro: '#6E2222' },
} as const;

/**
 * O CORTE. A assinatura geométrica: todo canto do jogo é cortado em 30°, nunca
 * arredondado — é o ângulo do hexágono do tabuleiro propagado para a UI.
 * `CHANFRO` é a fração do lado que o corte come.
 */
export const CHANFRO = 0.18;
/** Ângulos permitidos no desenho. Qualquer traço fora disso sai da família. */
export const ANGULOS = [0, 30, 60, 90, 120, 150] as const;

/** A grade em que todo glifo é desenhado. Ver `UnitGlyph.tsx`. */
export const GRADE = { lado: 24, margem: 2, traco: 2 } as const;

/** Cor de esmalte de um jogador. */
export function esmalteDe(playerId: string) {
  return playerId === 'p1' ? ESMALTE.p1 : ESMALTE.p2;
}
