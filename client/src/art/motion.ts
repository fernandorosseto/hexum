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
  /**
   * UM PASSO da marcha: o tempo de a peça atravessar UMA casa.
   *
   * Não é o tempo do movimento, é o tempo de uma casa — o movimento custa
   * tantos `passo` quantas casas ele tem. É o que faz andar duas casas levar o
   * dobro de andar uma, e é por isso que ele mora aqui em vez de sair de uma
   * duração fixa por lance: com duração fixa, a peça que anda mais longe anda
   * mais DEPRESSA, e o olho lê isso como salto.
   */
  passo: 110,
} as const;

/**
 * PULSO: as animações que NÃO terminam.
 *
 * `DURACAO` é efeito — começa, acontece, acaba, e o `ORCAMENTO` da §9 cobra
 * um teto porque o jogador está esperando ele passar. Um pulso é o contrário:
 * fica no ar enquanto o sinal existe, ninguém espera por ele, e o teto não se
 * aplica — um sinal que "cabe no orçamento" piscaria rápido demais para ser
 * respiração e viraria alarme.
 *
 * Mora aqui pelo mesmo motivo que tudo o mais: o tempo sai de um lugar só.
 * Antes o `dur="3s"` do ponto de movimento era um número cravado dentro do
 * JSX do `HexGrid`, e a lente da câmera lenta não o alcançava.
 */
export const PULSO = {
  /** O ponto do alcance de movimento: ambiente, lento. */
  movimento: 3000,
  /**
   * A MIRA do alvo. Mais rápida que o ponto porque não é ambiente: é a casa
   * em que o jogador vai clicar agora. E a opacidade NUNCA chega a zero
   * (`OPACIDADE_DA_MIRA`) — pisca-pisca que apaga deixa o sinal ausente
   * metade do tempo, e são 3 a 6 casas ao mesmo tempo.
   */
  mira: 1400,
} as const;

/** O fundo e o topo da respiração da mira: ela esmaece, nunca some. */
export const OPACIDADE_DA_MIRA = { fundo: 0.55, topo: 1 } as const;

/** Milissegundos para o `dur` do SMIL, já pela lente da câmera lenta. */
export function segundos(ms: number): string {
  return `${dur(ms) / 1000}s`;
}

/** O orçamento declarado da §9, que o teste cobra contra `DURACAO`. */
export const ORCAMENTO = { ataque: 250, morte: 400, feitico: 600 } as const;

/**
 * RITMO: as esperas que NÃO são animação.
 *
 * Também é tempo, então também mora aqui — mas o orçamento da §9 não se
 * aplica: ninguém está olhando um desenho nesses intervalos. São as pausas
 * entre ações, e elas existem para a partida ser legível, não para um efeito
 * caber na tela. Ficavam soltas como `1500`, `500` e `2000` dentro do store e
 * da tela de fim de jogo.
 */
export const RITMO = {
  /** Antes de passar a vez sozinho: o jogador precisa ver o que acabou. */
  autoPass: 1500,
  /** Entre o turno virar e a IA começar a pensar. */
  turnoDaIa: 500,
  /**
   * Entre o golpe e a linha de log que anuncia o fim da partida.
   *
   * O estado de jogo já é final quando o wrapper volta (§4), então a fase vira
   * GAME_OVER no INSTANTE do clique — antes de o golpe ter sido desenhado e
   * antes de o log do ataque ser escrito, que acontece junto do baque. Sem
   * esta espera o "fim de partida" aparecia ACIMA do golpe que matou o rei, e
   * o log contava a partida de trás para frente.
   *
   * 600ms cobre o golpe (120) e a queda do corpo (+320), e ainda sobra antes
   * de `telaDeFim` (2000) cobrir o tabuleiro: o jogador vê bater, vê cair, lê
   * por que acabou, e só então a tela de resultado sobe.
   */
  anuncioDeFim: 600,
  /** Antes de a tela de resultado cobrir o tabuleiro. */
  telaDeFim: 2000,
  /** Entre o descarte forçado e a IA retomar. */
  aposDescarte: 1000,
  /** O mesmo, em auto-jogo: ninguém está lendo o tabuleiro. */
  autoJogo: 200,
  /** Entre o turno virar e o gatilho da IA disparar (`useBot`). */
  gatilhoDaIa: 300,
  /** De quanto em quanto a IA pergunta se a animação acabou. */
  esperaDeAnimacao: 60,
  /** Entre desistir no PvP e a volta ao menu, para a sala fechar antes. */
  saidaDaSala: 500,
  /** Quanto a tela de resultado espera antes de voltar ao menu sozinha. */
  saidaAutomatica: 60_000,
  /** Quanto o adversário pode sumir antes de a gente avisar (sem heartbeat). */
  abandonoSuspeito: 45_000,
  /** E antes de a gente OFERECER o encerramento ao jogador que ficou. */
  abandonoConfirmado: 120_000,
  /** De quanto em quanto o cliente local checa o tempo sem notícia do outro. */
  vigiaDeAbandono: 1_000,
} as const;

/**
 * CÂMERA LENTA (`?lento=4` na URL, ou `localStorage.hexumLento`).
 *
 * Uma animação de 120ms não se olha: `page.screenshot` demora mais do que ela
 * dura, e foi preciso serializar o SVG no meio do quadro para enxergar que o
 * anel de baque nascia dentro da medalha da peça (§4, "quadro congelado").
 * Isso serve para medir, não para DECIDIR — decidir é olho, e olho precisa
 * ver a coisa acontecer no jogo de verdade.
 *
 * O fator multiplica TODO tempo de animação num lugar só: `dur()`. Como a
 * janela de `isResolving` e os `setTimeout` dos agendadores também passam por
 * `dur()`, o jogo inteiro desacelera junto e nada atropela nada.
 *
 * `DURACAO` NÃO é multiplicada: ela continua sendo a verdade que o teste de
 * orçamento cobra. Câmera lenta é lente, não decisão de projeto.
 *
 * Lido uma vez, na carga do módulo, porque `art/` também é carregado fora do
 * navegador (`npm run arte`, `npm run marca`, os testes em jsdom) — daí o
 * try/catch e o `typeof`.
 */
function lerLentidao(): number {
  try {
    if (typeof window === 'undefined') return 1;
    const daUrl = new URLSearchParams(window.location.search).get('lento');
    const guardado = window.localStorage?.getItem('hexumLento');
    const bruto = Number(daUrl ?? guardado ?? 1);
    if (!Number.isFinite(bruto)) return 1;
    // Teto de 10: acima disso a janela de clique fica tão longa que o jogo
    // deixa de ser jogável e a medição deixa de dizer algo sobre o jogo.
    return Math.min(10, Math.max(1, bruto));
  } catch {
    return 1;
  }
}

export const LENTIDAO = lerLentidao();

/**
 * A duração de verdade: o número do projeto vezes a lente.
 *
 * TODO prazo de animação passa por aqui — o `transition` do framer (via
 * `tempo`), os `setTimeout` dos agendadores e a janela de `isResolving`.
 * Número cru de duração em qualquer outro lugar é bug: há varredura de fonte
 * que falha (`art/motion.test.ts`).
 */
export function dur(ms: number): number {
  return ms * LENTIDAO;
}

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
  return ANIMACOES_LIGADAS ? dur(ms) / 1000 : 0;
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
    raiz.setProperty(`--tempo-${nome}`, `${dur(ms)}ms`);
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
 * A MARCHA: a peça atravessando o caminho CASA POR CASA.
 *
 * Recebe os centros em pixel das casas do percurso (a de partida inclusive) e
 * devolve os quadros-chave para o `motion.g`. Com duas casas ou menos de
 * percurso não há nada a contar e devolve `null`: quem anda uma casa só segue
 * na mola de sempre.
 *
 * POR QUE ISTO EXISTE. Interpolar direto de A a C passa pelo centro de B — a
 * geometria é a mesma —, mas passa EM VELOCIDADE: a peça atravessa a casa do
 * meio no auge da mola, sem nunca estar nela, e o olho lê salto. A marcha
 * desacelera em cada casa do caminho (`times` reparte o percurso em trechos
 * iguais e a suavização é por trecho), então a peça POUSA em cada uma. É a
 * diferença entre "foi de A para C" e "andou de A até C".
 *
 * É desenho puro: o estado de jogo já é final quando isto roda (§4), e cortar
 * a marcha no meio não perde nada.
 */
export function marchaDePeca(
  percurso: { x: number; y: number }[],
): { x: number[]; y: number[]; transition: Record<string, unknown> } | null {
  if (percurso.length < 3) return null;
  const passos = percurso.length - 1;
  // `times` reparte o percurso em trechos IGUAIS: um `passo` por casa, e por
  // isso andar três casas leva uma vez e meia o que leva andar duas.
  const times = percurso.map((_, i) => i / passos);
  return {
    x: percurso.map((p) => p.x),
    y: percurso.map((p) => p.y),
    transition: {
      duration: tempo(DURACAO.passo * passos),
      times,
      // Uma suavização POR TRECHO (o framer repete a última quando faltam):
      // é ela que faz a peça assentar em cada casa em vez de deslizar por cima.
      ease: SUAVIZACAO.sopro,
    },
  };
}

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
