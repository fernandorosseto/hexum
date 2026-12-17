// ============================================================
//  art/motion.ts
//  O VOCABULÁRIO DE MOVIMENTO. Duração, suavização e o interruptor.
//
//  `tokens.ts` é a fonte única da APARÊNCIA; este arquivo é a fonte única do
//  TEMPO. A regra é a mesma, e pelo mesmo motivo: enquanto cada efeito
//  escolhia a sua duração, o jogo tinha dezoito ritmos diferentes — a
//  investida do Cavaleiro levava 1,6s e o ataque simples 0,7s, sem que
//  ninguém tivesse decidido isso.
//
//  O ORÇAMENTO está no `Design_Visual.md` §9 e é cobrado por teste
//  (`motion.test.ts`), não por boa vontade:
//
//    ataque ≤ 250ms · morte ≤ 400ms · feitiço ≤ 600ms
//
//  Acima disso o jogador ESPERA, e esperar é o que fazia o turno da IA levar
//  12–16s de parede. Efeito que não cabe no orçamento não entra: a pergunta
//  que ele tem que responder é "o que eu informo que o estado final não
//  informa?", e quase nenhum dos dezoito respondia.
// ============================================================

/**
 * INTERRUPTOR DE ANIMAÇÃO.
 *
 * Em `false` o jogo fica PARADO: nada pulsa, nada explode, nada entra
 * crescendo. O estado de jogo não muda em nada — animação aqui sempre foi
 * APRESENTAÇÃO e nunca escreveu regra (CLAUDE.md §4, "separação simulação /
 * apresentação"). É por isso que desligar é seguro, e é por isso que ela pôde
 * ficar desligada uma fase inteira enquanto era redesenhada.
 *
 * Três coisas acontecem quando está `false`:
 *
 * 1. Os agendadores de `store/animationActions.ts` não agendam nada: aplicam
 *    o desfecho visual (log + soltar o corpo) na hora.
 * 2. `isResolving` não sobe, então o clique humano não trava e o turno da IA
 *    não espera desenho.
 * 3. `index.css` zera `animation` e `transition` sob `data-animacoes="off"`,
 *    o que apaga também o que vem do Tailwind (`animate-pulse`, `animate-ping`,
 *    `animate-spin`) e os `@keyframes` do próprio jogo.
 *
 * O que o CSS NÃO alcança é o framer-motion, que escreve `transform` por JS —
 * daí `tempo()` devolver zero e `entradaDePeca` ter as duas versões.
 */
export const ANIMACOES_LIGADAS = true;

/**
 * As durações do jogo, em milissegundos. TODA animação sai daqui.
 *
 * As compostas (`ataque`, `feitico`) são a soma das suas partes, e há teste
 * que confere: é o que impede um efeito de crescer "só 100ms" sem ninguém ver.
 */
export const DURACAO = {
  /** O baque na peça atingida: recuo curto e anel de impacto. */
  impacto: 130,
  /** O golpe indo do atacante ao alvo (corte ou voo de projétil). */
  golpe: 120,
  /**
   * ATAQUE INTEIRO, ponta a ponta: golpe + impacto. Orçamento: 250ms, e
   * usa-o todo — medido em quadro congelado no navegador: com 100ms o anel
   * de impacto passava em dois quadros e meio, e no tabuleiro inteiro isso
   * não é "rápido", é "não vi".
   */
  ataque: 250,
  /** O corpo caindo. Orçamento: 400ms. */
  morte: 320,
  /** A conjuração: chegada + floração + assentamento. Orçamento: 600ms. */
  feitico: 520,
  /** A cura, que é feitiço curto na peça. */
  cura: 300,
} as const;

/** O orçamento declarado da §9, que o teste cobra contra `DURACAO`. */
export const ORCAMENTO = { ataque: 250, morte: 400, feitico: 600 } as const;

/**
 * As curvas. Três, e cada uma diz uma física:
 *  - `golpe` sai rápido e assenta devagar (o que foi lançado chega e para);
 *  - `queda` acelera (o que vem do alto cai);
 *  - `sopro` abre e desacelera (o que floresce no lugar).
 */
export const SUAVIZACAO = {
  golpe: [0.16, 1, 0.3, 1],
  queda: [0.5, 0, 0.75, 0],
  sopro: [0.33, 1, 0.68, 1],
} as const;

/**
 * A duração como o framer-motion quer (segundos), já respeitando o
 * interruptor: com a animação desligada TUDO dura zero, e o componente não
 * precisa perguntar se está ligado.
 */
export function tempo(ms: number): number {
  return ANIMACOES_LIGADAS ? ms / 1000 : 0;
}

/**
 * Marca o `<html>` para a regra de CSS pegar, e LEVA AS DURAÇÕES JUNTO.
 *
 * Mesma mecânica de `aplicarTema` com as cores, e pelo mesmo motivo: sem isto
 * o `index.css` escreveria `0.4s` à mão e o jogo teria duas fontes de tempo —
 * a tabela aqui em cima e um número solto numa folha de estilo, livre para
 * divergir. Chamado uma vez, no `main.tsx`, antes do primeiro render.
 */
export function aplicarModoDeAnimacao(doc: Document = document): void {
  doc.documentElement.dataset.animacoes = ANIMACOES_LIGADAS ? 'on' : 'off';
  const raiz = doc.documentElement.style;
  for (const [nome, ms] of Object.entries(DURACAO)) {
    raiz.setProperty(`--tempo-${nome}`, `${ms}ms`);
  }
}

/**
 * Props de entrada/saída de uma peça no tabuleiro, para o `motion.g`.
 *
 * A SAÍDA PRECISA RESOLVER: é o `AnimatePresence` que desmonta a peça no fim
 * dela. Com a animação desligada ela resolve em tempo zero.
 *
 * Quem desenha a MORTE não é isto: o corpo fica na tela por `dyingUnits` (a
 * camada de vista) e cai com `quedaDeCorpo`, abaixo.
 */
export const entradaDePeca = ANIMACOES_LIGADAS
  ? {
      initial: { scale: 0.8, opacity: 0 },
      animate: { scale: 1, opacity: 1 },
      transition: { duration: tempo(DURACAO.impacto), ease: SUAVIZACAO.sopro },
      exit: { opacity: 0, transition: { duration: tempo(DURACAO.impacto) } },
    }
  : {
      initial: false as const,
      animate: { scale: 1, opacity: 1 },
      exit: { opacity: 1, transition: { duration: 0 } },
    };

/**
 * O CORPO CAINDO. Tomba para o lado e afunda — não "some": sumir não informa
 * nada, e a pergunta do orçamento é justamente essa. Quem segura o corpo na
 * tela é `dyingUnits`; aqui está só o desenho dele.
 */
export const quedaDeCorpo = ANIMACOES_LIGADAS
  ? {
      initial: { scale: 1, opacity: 1, rotate: 0 },
      animate: { scale: 0.72, opacity: 0, rotate: 16 },
      transition: { duration: tempo(DURACAO.morte), ease: SUAVIZACAO.queda },
    }
  : { initial: false as const, animate: { opacity: 0 }, transition: { duration: 0 } };
