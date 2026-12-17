/**
 * INTERRUPTOR DE ANIMAÇÃO.
 *
 * Ligue em `false` e o jogo fica PARADO: nada pulsa, nada explode, nada entra
 * crescendo. O estado de jogo não muda em nada — animação aqui sempre foi
 * APRESENTAÇÃO e nunca escreveu regra (CLAUDE.md §4, "separação simulação /
 * apresentação"). Por isso desligar é seguro: o tabuleiro continua exato.
 *
 * Está desligado de propósito, para a animação ser redesenhada uma a uma.
 * Para rever a coreografia antiga, ponha `true` — nada mais precisa mudar.
 *
 * Três coisas acontecem quando está `false`:
 *
 * 1. Os agendadores de `store/animationActions.ts` não agendam nada: aplicam o
 *    desfecho visual (log + limpar `dyingUnits`) na hora.
 * 2. `isResolving` não sobe, então o clique humano não trava e o turno da IA
 *    deixa de esperar as animações — ele cai de 12–16s para ~1s. Esse tempo
 *    SEMPRE foi ritmo de apresentação, nunca cálculo.
 * 3. `index.css` zera `animation` e `transition` sob `data-animacoes="off"`,
 *    o que apaga também o que vem do Tailwind (`animate-pulse`, `animate-ping`,
 *    `animate-spin`) e os `@keyframes` do próprio jogo.
 *
 * O que o CSS NÃO alcança é o framer-motion, que escreve `transform` por JS —
 * daí `entradaDePeca` logo abaixo.
 */
export const ANIMACOES_LIGADAS = false;

/** Marca o `<html>` para a regra de CSS pegar. Chamado uma vez, no `main.tsx`. */
export function aplicarModoDeAnimacao(doc: Document = document): void {
  doc.documentElement.dataset.animacoes = ANIMACOES_LIGADAS ? 'on' : 'off';
}

/**
 * Props de entrada/saída de uma peça no tabuleiro, para o `motion.g`.
 * Com animação desligada, `initial: false` manda o framer-motion pular a
 * animação de entrada, e a saída resolve em tempo zero (a saída PRECISA
 * resolver: é o `AnimatePresence` que desmonta a peça no fim dela).
 */
export const entradaDePeca = ANIMACOES_LIGADAS
  ? {
      initial: { scale: 0, opacity: 0 },
      animate: { scale: 1, opacity: 1 },
      exit: { scale: 0, opacity: 0, transition: { duration: 0.3 } },
    }
  : {
      initial: false as const,
      animate: { scale: 1, opacity: 1 },
      exit: { opacity: 1, transition: { duration: 0 } },
    };
