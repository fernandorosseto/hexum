// ============================================================
//  ui/cartaMedidas.ts
//  AS MEDIDAS da carta — os três tamanhos, em dado puro.
//
//  Mora à parte de `Carta.tsx` porque quem monta uma GRADE de cartas precisa
//  da largura de desenho para calibrar as colunas, e um arquivo de componente
//  não pode exportar constante (o fast refresh do Vite desliga, e o ESLint
//  reprova). Mesma divisão de `cartaDados.ts`: o dado de um lado, o desenho
//  do outro.
//
//  A conta que originou isto: o construtor de baralho mandava a carta
//  `esticar` dentro de uma grade de colunas fixas, então a LARGURA vinha da
//  coluna (242px num monitor de 1280) e a ALTURA vinha do conteúdo (201px) —
//  uma carta deitada, de razão 0,83, que ninguém tinha escolhido. Ver
//  `PROPORCAO_DA_CARTA` em `art/tokens.ts`.
// ============================================================
import { TIPO } from '../art/tokens';

export type TamanhoDeCarta = 'pequena' | 'media' | 'grande';

/** Os três tamanhos. Tudo em múltiplos do passo de `ESPACO`, nada no olho. */
export const MEDIDAS: Record<TamanhoDeCarta, {
  largura: number; janela: number; glifo: number; perna: number;
  nome: number; rotulo: number; regra: number | null; linhas: number | null; stats: number;
}> = {
  pequena: { largura: 92,  janela: 56,  glifo: 38, perna: 8,  nome: 11,          rotulo: 8,  regra: null,       linhas: null, stats: 11 },
  // Três linhas é a §6 do `Design_Visual.md`, e é o que mantém a GRADE: numa
  // grade de cartas, regra longa estica uma e as vizinhas ficam flutuando.
  media:   { largura: 158, janela: 92,  glifo: 62, perna: 11, nome: TIPO.corpo,  rotulo: 10, regra: TIPO.micro, linhas: 3,    stats: TIPO.micro },
  grande:  { largura: 232, janela: 132, glifo: 92, perna: 14, nome: TIPO.titulo, rotulo: 11, regra: TIPO.corpo, linhas: null, stats: TIPO.base },
};

/**
 * A largura com que cada tamanho foi DESENHADO.
 *
 * Exportada porque quem monta uma grade de cartas precisa dela para calibrar
 * as colunas: sem isso a grade escolhe a largura e a carta obedece, que foi
 * como o construtor acabou com cartas de 242×201 — deitadas. A coluna agora
 * se mede pela carta, e não a carta pela coluna.
 */
export const larguraDaCarta = (tamanho: TamanhoDeCarta) => MEDIDAS[tamanho].largura;
