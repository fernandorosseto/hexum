// ============================================================
//  ui/rotaDeStatus.ts
//  A única rota do jogo — e ela não precisa de router.
// ============================================================

/**
 * `vercel.json` já reescreve `/(.*)` para `/index.html`, então qualquer caminho
 * serve o mesmo bundle e quem escolhe a tela é este predicado. Trazer um router
 * para UMA rota custaria mais do que resolve: a tela de jogo sai de
 * `currentView`, no store, e continua saindo.
 *
 * Aceita com e sem barra no fim porque as duas chegam — quem digita escreve
 * `/status`, e quem copia um link às vezes leva a barra junto. E ignora caixa
 * porque o caminho vem do navegador, não de nós.
 */
export function ehRotaDeStatus(caminho: string): boolean {
  return /^\/status\/?$/i.test(caminho);
}
