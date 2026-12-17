/**
 * Tipos do gerador da folha de contato (`npm run arte`).
 *
 * O script é `.mjs` de propósito: ele roda em Node puro, fora do bundle do
 * app, e não deve depender de compilação para funcionar. Este arquivo existe
 * só para o teste poder IMPORTAR `TAMANHOS` em vez de repetir os números —
 * repetir seria a mesma falha que a folha existe para impedir: uma segunda
 * cópia da verdade.
 */

/** Os três tamanhos de `Design_Visual.md` §11: a ficha, a mão, o badge. */
export const TAMANHOS: number[];

export function montarHtml(entrada: {
  classes: string[];
  glifos: Record<string, unknown>;
  tokens: Record<string, never> | Record<string, unknown>;
  Aro?: unknown;
}): string;
