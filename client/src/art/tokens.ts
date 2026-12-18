/**
 * TOKENS VISUAIS — fonte única da aparência do jogo.
 *
 * Regra: nenhum componente inventa cor, raio, ângulo ou espaçamento. Tudo sai
 * daqui (ou do `:root` do `index.css`, que espelha estes mesmos valores para o
 * CSS). Era a falta disso que deixava o jogo com nove cores de sinal e dois
 * pares de cor de jogador ao mesmo tempo (ciano/rosa no sprite, verde/roxo no
 * `--p1-hex`).
 *
 * O documento que explica as escolhas é `Design_Visual.md`.
 */

/**
 * Pedra: a superfície. Só o tabuleiro, os painéis e o texto usam esta escala.
 *
 * `200` não estava na tabela original do `Design_Visual.md`: entrou na 7.2
 * porque o fundo claro precisa de um degrau entre `100` e `300` — `300` é
 * escuro demais para fundo e `100` não contrasta com o tile. O documento foi
 * atualizado junto.
 */
export const PEDRA = {
  900: '#14181D',
  800: '#1B2027',
  700: '#232A33',
  600: '#2E3742',
  400: '#5C6977',
  300: '#8E9AA8',
  200: '#C4CDD8',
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
 * `CHANFRO` é a fração do lado que o corte come (os dois cantos somados).
 */
export const CHANFRO = 0.18;
/**
 * O chanfro do TILE é menor que o dos painéis, e não por gosto: no tabuleiro
 * o corte vira VÃO entre casas vizinhas (duas casas cortam o mesmo canto), e a
 * 0,18 o vão fica largo a ponto de o tabuleiro parar de ler como uma trama
 * hexagonal e virar um punhado de octógonos soltos. Medido no navegador.
 */
export const CHANFRO_TILE = 0.09;
/** Ângulos permitidos no desenho. Qualquer traço fora disso sai da família. */
export const ANGULOS = [0, 30, 60, 90, 120, 150] as const;
/**
 * O corte é de 30° *medidos da horizontal*, que é o ângulo das arestas
 * inclinadas de um hexágono de bico para cima — por isso a perna vertical do
 * corte é menor que a horizontal, e não é um chanfro de 45°.
 */
export const CORTE_TAN = Math.tan(Math.PI / 6);

/** A grade em que todo glifo é desenhado. Ver `UnitGlyph.tsx`. */
export const GRADE = { lado: 24, margem: 2, traco: 2 } as const;

/**
 * A PROPORÇÃO DA CARTA: altura dividida por largura.
 *
 * 1,4 é a carta de baralho de pôquer (2,5 × 3,5 polegadas) — a proporção que
 * a mão da pessoa já conhece de qualquer jogo de cartas, e a que faz um
 * retângulo ler como CARTA e não como caixa.
 *
 * Isto existe porque não existia, e a conta mostrou o estrago. `MEDIDAS`
 * (`ui/Carta.tsx`) declarava só a LARGURA e deixava a altura cair do
 * conteúdo, então a mesma carta tinha quatro proporções na mesma build:
 *
 *   mão                92×131  →  1,42   (que é pôquer, por acaso)
 *   detalhe           232×296  →  1,28
 *   construtor, celular 175×201 →  1,15
 *   construtor, desktop 242×201 →  0,83  ← mais LARGA que alta
 *
 * A última é uma carta DEITADA, e ninguém tinha escolhido isso: o construtor
 * mandava `esticar`, a largura virava a da coluna da grade (242px num monitor
 * de 1280) e a altura continuava sendo nome + janela + faixa + três linhas de
 * regra. Largura por fora, altura por dentro, e a proporção no meio sem
 * dono. O tamanho `media` foi desenhado com 158px de largura e NUNCA apareceu
 * na tela, porque todo uso dele estica.
 *
 * É PISO, não gaiola: a carta nunca fica mais baixa que `largura × 1,4`, e
 * pode passar disso quando a regra é longa (o tamanho `grande` não corta a
 * regra, de propósito). O piso não se aplica à carta esticada, porque ali
 * quem manda na largura é o contêiner.
 *
 * As outras proporções do jogo já tinham dono, e é por isso que elas não
 * derivaram: a CASA sai da matemática do hexágono (topo chato de raio r mede
 * 2r × √3r, razão 0,866, em `board/HexUtils.ts`), o GLIFO sai da `GRADE` de
 * 24 acima, o texto sai de `TIPO` e o espaço de `ESPACO`.
 */
export const PROPORCAO_DA_CARTA = 1.4;

/**
 * Escala tipográfica modular. Nada de tamanho intermediário inventado.
 *
 * DUAS famílias, e a divisão de trabalho entre elas é regra, não gosto:
 * `texto` é Inter e carrega tudo que se LÊ — regra de carta, log de combate,
 * nome de carta, e TODO NÚMERO. `display` é Cinzel, uma capitular romana
 * inscricional, e só aparece em CAIXA ALTA e grande: título de tela,
 * cabeçalho, rótulo de faixa. Medido lado a lado antes de escolher (ver
 * `assets/fontes/README.md`): as minúsculas de Cinzel são versaletes e um
 * nome de carta fica mais difícil de varrer nela, e os algarismos têm
 * desenho de texto, que estraga o relógio do HUD. É a única coisa na tela
 * que diz "gravado em metal" sem desenhar nada — e para isso basta o pouco
 * em que ela aparece.
 *
 * As duas são hospedadas no repositório. O `@import` do Google Fonts que
 * havia aqui era requisição externa e bloqueante, e o único erro de console
 * que sobrava na verificação de navegador da auditoria.
 */
export const TIPO = {
  familia: {
    display: "'Cinzel', Georgia, serif",
    texto: "'Inter', system-ui, Avenir, Helvetica, Arial, sans-serif",
  },
  micro: 12,
  corpo: 14,
  base: 16,
  titulo: 20,
  display: 28,
  rastreio: { normal: '0', largo: '0.08em', titulo: '0.3em' },
  peso: { normal: 400, forte: 600, negro: 700, display: 900 },
} as const;

/** Espaçamento. Múltiplos de 4, que é a metade do passo do glifo. */
export const ESPACO = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 40 } as const;

/**
 * O VÉU: o escurecimento que separa um diálogo do resto da tela, e o degradê
 * que faz a mão se ler por cima do tabuleiro no celular.
 *
 * É a MESMA tinta da pedra mais escura (`PEDRA[900]`, que é rgb(20,24,29)),
 * com alfa. Existe como token porque eram seis valores diferentes espalhados
 * (`bg-black/60`, `bg-black/70`, `bg-black/80`, `bg-black/20`, dois `rgba`
 * escritos à mão) para dizer a mesma coisa: "o que está atrás não é o
 * assunto agora". Véu não é cor nova, é profundidade.
 */
export const VEU = {
  forte: 'rgba(20, 24, 29, 0.86)',
  base: 'rgba(20, 24, 29, 0.82)',
  fraco: 'rgba(20, 24, 29, 0.45)',
  tenue: 'rgba(20, 24, 29, 0.20)',
} as const;

/**
 * Raio de canto. Quase zero de propósito: o jogo corta cantos, não os
 * arredonda (ver `corteCss`). `pilula` existe só para o que É redondo —
 * medalha de peça, avatar, badge numérico.
 */
export const RAIO = { nenhum: 0, minimo: 2, pilula: 9999 } as const;

/**
 * Elevação. UMA fonte de luz, do alto à esquerda — por isso toda sombra cai
 * para baixo e para a direita. É a consistência da luz que lê como "polido";
 * não é brilho.
 */
export const ELEVACAO = {
  nenhuma: 'none',
  baixa: '2px 3px 6px rgba(20, 24, 29, 0.18)',
  media: '4px 6px 16px rgba(20, 24, 29, 0.22)',
  alta: '8px 12px 32px rgba(20, 24, 29, 0.30)',
} as const;

/**
 * A sombra da peça sobre o tabuleiro, em partes: curta, porque a peça está
 * APOIADA nele, e deslocada para baixo e para a direita como todas as outras.
 * Em partes porque SVG a consome por `drop-shadow()` e CSS por `box-shadow`, e
 * um valor só para os dois significaria recortar string em tempo de execução.
 */
export const SOMBRA_PECA = { dx: 3, dy: 4, desfoque: 8, cor: 'rgba(20, 24, 29, 0.35)' } as const;

/** A mesma sombra como filtro de SVG. */
export const sombraDePeca = (): string =>
  `drop-shadow(${SOMBRA_PECA.dx}px ${SOMBRA_PECA.dy}px ${SOMBRA_PECA.desfoque}px ${SOMBRA_PECA.cor})`;

/**
 * TEMA. O tabuleiro claro é o padrão (ver `Design_Visual.md` §3): superfície
 * clara, peça escura, latão como único brilho. O tema escuro continua
 * existindo, e é uma troca destes valores — não uma segunda folha de estilo.
 *
 * `faceAlta`/`faceBaixa` são as duas pontas da faixa de luminosidade do tile,
 * e a faixa é ESTREITA de propósito: o tabuleiro inteiro vive em ~10% de
 * variação de valor, senão compete com a peça e perde.
 */
export interface Tema {
  /**
   * O latão do SINAL, escolhido por tema e não por gosto: `LATAO.claro` sobre
   * o tile claro dá contraste 1,55 — a casa selecionada quase some em escala
   * de cinza, que é justamente o que a 7.3 existe para impedir. O escuro dá
   * 2,90 no tema claro e 3,87 no escuro. Há teste cobrando isso.
   */
  destaque: string;
  fundoDe: string;
  fundoPara: string;
  vinheta: string;
  trama: string;
  faceAlta: string;
  faceBaixa: string;
  aresta: string;
  aro: string;
  texto: string;
  textoFraco: string;
  /**
   * A MOLDURA. O tabuleiro é claro e a moldura é escura — é a mesma decisão
   * da §3 do `Design_Visual.md`, uma camada acima: o HUD, os menus e os
   * diálogos são o que SEGURA o tabuleiro, e para segurar precisam recuar.
   * Não dá para derivar de `faceAlta`: no tema escuro a mesa já é a pedra
   * mais escura, e uma moldura de PEDRA[900] sumiria dentro dela — por isso
   * a moldura é token de tema, e sobe um degrau quando a mesa desce.
   */
  moldura: string;
  molduraAlta: string;
  molduraAresta: string;
  molduraTexto: string;
  molduraTextoFraco: string;
}

export const TEMAS: Record<'claro' | 'escuro', Tema> = {
  claro: {
    destaque: LATAO.escuro,
    fundoDe: PEDRA[300],
    fundoPara: PEDRA[400],
    vinheta: 'rgba(20, 24, 29, 0.22)',
    trama: 'rgba(20, 24, 29, 0.04)',
    faceAlta: PEDRA[50],
    faceBaixa: PEDRA[100],
    aresta: PEDRA[300],
    aro: PEDRA[600],
    texto: PEDRA[900],
    textoFraco: PEDRA[400],
    moldura: PEDRA[900],
    molduraAlta: PEDRA[800],
    molduraAresta: PEDRA[600],
    molduraTexto: PEDRA[50],
    molduraTextoFraco: PEDRA[300],
  },
  escuro: {
    destaque: LATAO.claro,
    fundoDe: PEDRA[900],
    fundoPara: PEDRA[800],
    vinheta: 'rgba(0, 0, 0, 0.45)',
    trama: 'rgba(242, 245, 248, 0.04)',
    faceAlta: PEDRA[600],
    faceBaixa: PEDRA[700],
    aresta: PEDRA[400],
    aro: PEDRA[900],
    texto: PEDRA[50],
    textoFraco: PEDRA[300],
    moldura: PEDRA[700],
    molduraAlta: PEDRA[600],
    molduraAresta: PEDRA[400],
    molduraTexto: PEDRA[50],
    molduraTextoFraco: PEDRA[200],
  },
};

/** O tema padrão. Trocar aqui troca o jogo inteiro. */
export const TEMA_PADRAO: 'claro' | 'escuro' = 'claro';

/** Cor de esmalte de um jogador. */
export function esmalteDe(playerId: string) {
  return playerId === 'p1' ? ESMALTE.p1 : ESMALTE.p2;
}

/**
 * O corte em CSS. Devolve um `clip-path` de octógono: os quatro cantos
 * cortados a 30°, a perna vertical derivada da horizontal por `CORTE_TAN`.
 * É a MESMA geometria de `pontosHexagonoChanfrado`, que é o ponto de ter uma
 * função só — painel e tile cortam igual porque cortam daqui.
 *
 * `cantos` escolhe QUAIS cantos são cortados, e é por isso que a variante mora
 * aqui e não no componente que a usa: a carta distingue o TIPO pelo corte
 * (`Design_Visual.md` §6 — tipo é corte e faixa, nunca cor de fundo), e a §4
 * do CLAUDE.md proíbe um segundo `clip-path` escrito à mão. Mesmo `CORTE_TAN`,
 * mesmos 30°, três recortes.
 */
export type CantosCortados = 'todos' | 'alto' | 'baixo';

export function corteCss(perna = 16, cantos: CantosCortados = 'todos'): string {
  const a = perna;
  const b = Number((perna * CORTE_TAN).toFixed(2));
  const alto = cantos !== 'baixo';
  const baixo = cantos !== 'alto';
  const pontos = [
    ...(alto ? [`${a}px 0`, `calc(100% - ${a}px) 0`, `100% ${b}px`] : ['0 0', '100% 0']),
    ...(baixo
      ? [`100% calc(100% - ${b}px)`, `calc(100% - ${a}px) 100%`, `${a}px 100%`, `0 calc(100% - ${b}px)`]
      : ['100% 100%', '0 100%']),
    ...(alto ? [`0 ${b}px`] : []),
  ];
  return `polygon(${pontos.join(', ')})`;
}

/**
 * A ORIENTAÇÃO do hexágono: onde cai o primeiro vértice, em graus.
 *
 * São duas, e elas NÃO são intercambiáveis:
 *
 * - `BICO_PARA_CIMA` é a da MARCA — vértice no topo e na base, arestas
 *   verticais nos lados. É o padrão de todo mundo que desenha hexágono aqui:
 *   o pip de mana, o custo da carta, o "carregando", a geometria do logotipo
 *   e do favicon. **Trocar este padrão gira a marca junto** e faz
 *   `client/public/favicon.svg` divergir do vetor — `art/marca.test.ts` cai.
 * - `TOPO_CHATO` é a da CASA do tabuleiro — vértice à esquerda e à direita,
 *   arestas horizontais em cima e embaixo. A grade de raio 3 nesta orientação
 *   fica MAIS ALTA DO QUE LARGA, que é o que aproveita a tela do celular
 *   (medido: 363×328 → 368×415 a 390×760, +28% de área).
 *
 * As duas são o mesmo hexágono girado 30°, então as arestas das duas
 * continuam na família de ângulos do projeto. Ver `Design_Visual.md` §7.
 */
export const BICO_PARA_CIMA = -30;
export const TOPO_CHATO = 0;

/**
 * A orientação que o TABULEIRO usa, em toda tela. Quem desenha um hexágono
 * que precisa combinar com a CASA lê daqui — e são duas camadas que nunca se
 * veem: `board/` (o tile, o realce, a mira, os efeitos) e `art/` (o selo do
 * cursor bloqueado). `art/` não importa de `board/`, então a escolha mora no
 * único lugar que os dois leem.
 *
 * Quem desenha hexágono de MARCA (pip de mana, custo, "carregando",
 * logotipo, favicon) NÃO lê daqui: aquilo é `BICO_PARA_CIMA` por definição, e
 * seguir o tabuleiro giraria o favicon.
 */
export const GIRO_DO_TABULEIRO = TOPO_CHATO;

/** Os seis vértices de um hexágono, para `points` de SVG. */
export function pontosHexagono(raio: number, giro = BICO_PARA_CIMA): string {
  const pontos: string[] = [];
  for (let i = 0; i < 6; i++) {
    const rad = (Math.PI / 180) * (60 * i + giro);
    pontos.push(`${(raio * Math.cos(rad)).toFixed(2)},${(raio * Math.sin(rad)).toFixed(2)}`);
  }
  return pontos.join(' ');
}

/**
 * O mesmo hexágono com os seis cantos cortados — o tile do tabuleiro.
 *
 * Cada vértice vira dois pontos, recuados ao longo das DUAS arestas vizinhas,
 * então as doze arestas resultantes continuam nos ângulos do hexágono: não há
 * como sair da família por acidente. `corte` é a fração do lado comida pelos
 * dois cantos somados, logo o recuo por canto é metade dela.
 */
export function pontosHexagonoChanfrado(
  raio: number,
  corte = CHANFRO,
  giro = BICO_PARA_CIMA,
): string {
  const v: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const rad = (Math.PI / 180) * (60 * i + giro);
    v.push([raio * Math.cos(rad), raio * Math.sin(rad)]);
  }
  const t = corte / 2;
  const pontos: string[] = [];
  for (let i = 0; i < 6; i++) {
    const atual = v[i];
    const anterior = v[(i + 5) % 6];
    const proximo = v[(i + 1) % 6];
    const para = ([x, y]: [number, number]) => `${x.toFixed(2)},${y.toFixed(2)}`;
    pontos.push(para([
      atual[0] + (anterior[0] - atual[0]) * t,
      atual[1] + (anterior[1] - atual[1]) * t,
    ]));
    pontos.push(para([
      atual[0] + (proximo[0] - atual[0]) * t,
      atual[1] + (proximo[1] - atual[1]) * t,
    ]));
  }
  return pontos.join(' ');
}
