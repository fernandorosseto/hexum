import { describe, it, expect } from 'vitest';

/**
 * O PAR DE COR DE JOGADOR APOSENTADO NÃO PODE VOLTAR PELO TEXTO.
 *
 * A Fase 7.0 trocou verde/roxo por azul/vermelho no tabuleiro, e a §4 do
 * CLAUDE.md registra o estrago de ter dois pares rodando ao mesmo tempo. A
 * varredura de `superficie.test.ts` pegou a cor cravada em componente — mas
 * ninguém olhou o TEXTO, e o log continuou chamando o p2 de "Purple" por sete
 * fases: na invocação, na oferenda, na desistência, no fim por tempo e no fim
 * por baralho vazio. O jogador lia "Purple summoned…" olhando para uma peça
 * vermelha.
 *
 * Esta varredura é de FONTE, como a da cor: nenhum arquivo de `shared/src` ou
 * `client/src` pode nomear o par antigo. Comentários ficam de fora de
 * propósito — citar a doença não reprova a cura.
 */
const APOSENTADAS = /'(Purple|Roxo|Green|Verde)'/;

function semComentarios(fonte: string): string {
  return fonte
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter(linha => !/^\s*(\/\/|\*)/.test(linha))
    .join('\n');
}

describe('o par de cor de jogador aposentado não vive no texto', () => {
  const fontes: Record<string, string> = {
    ...import.meta.glob('../**/*.{ts,tsx}', { eager: true, query: '?raw', import: 'default' }),
    ...import.meta.glob('../../../shared/src/**/*.ts', { eager: true, query: '?raw', import: 'default' }),
  };

  it('varre arquivos de verdade', () => {
    expect(Object.keys(fontes).length).toBeGreaterThan(60);
  });

  it('nenhum arquivo nomeia Purple, Roxo, Green ou Verde', () => {
    const culpados: string[] = [];
    for (const [caminho, fonte] of Object.entries(fontes)) {
      if (caminho.includes('corDeJogador.test')) continue;
      for (const [n, linha] of semComentarios(fonte).split('\n').entries()) {
        if (APOSENTADAS.test(linha)) culpados.push(`${caminho}:${n + 1} → ${linha.trim().slice(0, 80)}`);
      }
    }
    expect(culpados).toEqual([]);
  });
});
