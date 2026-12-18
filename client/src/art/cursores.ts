// ============================================================
//  art/cursores.ts
//  Os CURSORES DO MOUSE — mesma família visual do tabuleiro.
//
//  Em vez de manter PNG/CUR solto (o que reabriria a dívida de raster da 7.8)
//  ou cravar cor em `index.css`, cada cursor nasce aqui como SVG vetorial
//  alimentado pelos tokens (`PEDRA` e `LATAO`) e é escrito nas variáveis
//  `--cursor-*` do `<html>`, pelo mesmo caminho de `art/tema.ts` e
//  `art/motion.ts`.
//
//  Contraste nas DUAS superfícies: o tabuleiro claro (`PEDRA[50]`) e a moldura
//  escura (`PEDRA[900]`). Por isso todo cursor carrega contorno e miolo em
//  polos opostos — lê nítido sobre pedra clara, sobre painel escuro e sobre
//  botão de latão.
//
//  Silhueta primeiro (`Design_Visual.md` §2): cada estado muda de FORMA, não
//  só de cor — ponteira heráldica (padrão), manopla apontando em latão (ação /
//  link), barra I chanfrada (texto), selo hexagonal cortado (bloqueado, e é o
//  único hexágono daqui que segue a CASA do tabuleiro e não a marca),
//  manopla aberta (arrastar), punho fechado em latão (segurando) e seta dupla
//  (redimensionar). Nenhum usa o vermelho do p2.
// ============================================================
import { GIRO_DO_TABULEIRO, LATAO, PEDRA, pontosHexagono } from './tokens';

/** Tamanho da caixa de cada cursor, em px (≤ 32px para nitidez em qualquer DPI). */
export const TAMANHO_CURSOR = 28;

export interface DefinicaoDeCursor {
  /** Ponto ativo (hotspot) em pixels, relativo ao canto superior esquerdo. */
  hotspot: readonly [number, number];
  /** Palavra-chave nativa de reserva caso o navegador recuse o SVG. */
  reserva: string;
  /** SVG completo, com `xmlns`, `width` e `height` inteiros. */
  svg: string;
}

export type NomeDeCursor =
  | 'padrao'
  | 'acao'
  | 'texto'
  | 'bloqueado'
  | 'arrastar'
  | 'segurando'
  | 'redimensionar';

function envolverSvg(conteudo: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TAMANHO_CURSOR}" height="${TAMANHO_CURSOR}" viewBox="0 0 ${TAMANHO_CURSOR} ${TAMANHO_CURSOR}">${conteudo}</svg>`;
}

/**
 * Pontos do contorno da ponteira padrão.
 *
 * Todas as 7 arestas caem na grade de ângulos do Hexum (`[30, 60, 90, 150]`):
 * bissetriz a 60°, lâmina esquerda vertical (90°), lâmina direita a 30°,
 * chanfros perpendiculares a 150° e haste a 60°. Exportado para o teste
 * conferir que a ponteira obedece à mesma família geométrica do tile.
 */
export const PONTOS_PONTEIRA =
  '3,2 3,20 9.4,16.3 12.4,21.5 15.2,19.9 12.2,14.7 18.6,11';

/**
 * Gera os sete cursores do jogo a partir dos tokens atuais.
 * Função pura: sem DOM e sem efeito colateral.
 */
export function construirCursores(): Record<NomeDeCursor, DefinicaoDeCursor> {
  const escuro = PEDRA[900];
  const claro = PEDRA[50];
  const lataoClaro = LATAO.claro;
  const lataoBase = LATAO.base;
  const lataoEscuro = LATAO.escuro;

  // 1. PADRÃO: ponteira heráldica em pedra escura com borda clara e espinha sutil de latão.
  const padrao: DefinicaoDeCursor = {
    hotspot: [3, 2],
    reserva: 'default',
    svg: envolverSvg(
      `<polygon points="${PONTOS_PONTEIRA}" fill="${escuro}" stroke="${claro}" stroke-width="1.8" stroke-linejoin="bevel"/>`
      + `<line x1="6.8" y1="8.6" x2="10.2" y2="14.5" stroke="${lataoBase}" stroke-width="1.4" stroke-linecap="square"/>`,
    ),
  };

  // 2. AÇÃO / LINK: manopla geométrica em latão com punho chanfrado.
  //    Latão no Hexum significa "ação / olhe aqui"; contorno escuro garante
  //    leitura até por cima de um botão de latão ou do tabuleiro claro.
  const acao: DefinicaoDeCursor = {
    hotspot: [9, 2],
    reserva: 'pointer',
    svg: envolverSvg(
      `<path d="M8,3.2 L9.5,2 L11,3.2 L11,10 L12.5,9.2 L14,10 L14,10.8 L15.5,10 L17,10.8 L17,11.6 L18.5,10.8 L20,11.8 L20,17 L17.5,21 L9.5,21 L5.4,16.4 L4.2,13.8 L5.8,12.8 L8,14.5 Z" fill="${lataoClaro}" stroke="${escuro}" stroke-width="1.8" stroke-linejoin="bevel"/>`
      + `<polygon points="9.5,21 17.5,21 17.5,24.2 16,25 11,25 9.5,24.2" fill="${lataoEscuro}" stroke="${escuro}" stroke-width="1.6" stroke-linejoin="bevel"/>`
      + `<path d="M11,10 V14.5 M14,10.8 V14.5 M17,11.6 V14.8" stroke="${escuro}" stroke-width="1.2" stroke-linecap="square"/>`,
    ),
  };

  // 3. TEXTO: barra I com serifas chanfradas a 30° (eco da Cinzel) e losango de latão no centro.
  const texto: DefinicaoDeCursor = {
    hotspot: [14, 14],
    reserva: 'text',
    svg: envolverSvg(
      `<path d="M9.5,6.5 L12,5 L16,5 L18.5,6.5 M14,5 V23 M9.5,21.5 L12,23 L16,23 L18.5,21.5" fill="none" stroke="${escuro}" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="bevel"/>`
      + `<path d="M9.5,6.5 L12,5 L16,5 L18.5,6.5 M14,5 V23 M9.5,21.5 L12,23 L16,23 L18.5,21.5" fill="none" stroke="${claro}" stroke-width="1.6" stroke-linecap="square" stroke-linejoin="bevel"/>`
      + `<polygon points="14,11.6 16.2,14 14,16.4 11.8,14" fill="${lataoClaro}" stroke="${escuro}" stroke-width="1.1"/>`,
    ),
  };

  // 4. BLOQUEADO: selo hexagonal cortado. Sem vermelho — vermelho é esmalte do p2.
  //
  //    Este hexágono é o único do `art/` que segue o TABULEIRO
  //    (`GIRO_DO_TABULEIRO`) em vez do padrão da marca: ele diz "nesta CASA
  //    não", e um selo apontando para um lado sobre uma casa apontando para
  //    outro lê como dois sistemas. Os outros — pip de mana, custo, o
  //    "carregando", o logotipo — continuam de bico para cima, que é a marca.
  //
  //    O corte tem que se mover junto, e não por simetria: ele corre de VÉRTICE
  //    a vértice, que é o que o faz atravessar o selo de ponta a ponta em vez
  //    de cruzar uma aresta no meio. Deitado, os vértices caem a ±30° e ±90°,
  //    e o corte ia a 30°. Em pé eles caem a 0°, 60° e 120°, e das três só a
  //    horizontal lê como PROIBIÇÃO: a 60° e a 120° o selo vira letra ("Ø",
  //    "N") — olhado a 28px, que é o tamanho em que ele existe. A horizontal
  //    é a barra da placa de "entrada proibida", sem o vermelho (que aqui é
  //    esmalte do p2). Raio 7,5 contra 9 do selo, o mesmo recuo de antes.
  const selo = pontosHexagono(9, GIRO_DO_TABULEIRO);
  const corte = { x1: -7.5, y1: 0, x2: 7.5, y2: 0 };
  const bloqueado: DefinicaoDeCursor = {
    hotspot: [14, 14],
    reserva: 'not-allowed',
    svg: envolverSvg(
      `<g transform="translate(14 14)">`
      + `<polygon points="${selo}" fill="none" stroke="${escuro}" stroke-width="4.2" stroke-linejoin="bevel"/>`
      + `<line x1="${corte.x1}" y1="${corte.y1}" x2="${corte.x2}" y2="${corte.y2}" stroke="${escuro}" stroke-width="4.2" stroke-linecap="square"/>`
      + `<polygon points="${selo}" fill="none" stroke="${claro}" stroke-width="2" stroke-linejoin="bevel"/>`
      + `<line x1="${corte.x1}" y1="${corte.y1}" x2="${corte.x2}" y2="${corte.y2}" stroke="${claro}" stroke-width="2" stroke-linecap="square"/>`
      + `</g>`,
    ),
  };

  // 5. ARRASTAR (grab): manopla aberta em pedra clara, punho em latão.
  const arrastar: DefinicaoDeCursor = {
    hotspot: [14, 14],
    reserva: 'grab',
    svg: envolverSvg(
      `<path d="M8.5,12.5 L6.2,10.8 L4.8,12 L6.5,15.5 L9.5,20.5 L18.5,20.5 L21,15.8 L21,8.5 L19.5,7.5 L18,8.5 L18,6.8 L16.5,5.8 L15,6.8 L15,6 L13.5,5 L12,6 L12,7.2 L10.5,6.2 L9,7.2 L9,12.5 Z" fill="${claro}" stroke="${escuro}" stroke-width="1.8" stroke-linejoin="bevel"/>`
      + `<polygon points="9.5,20.5 18.5,20.5 18.5,23.5 17,24.3 11,24.3 9.5,23.5" fill="${lataoBase}" stroke="${escuro}" stroke-width="1.6" stroke-linejoin="bevel"/>`
      + `<path d="M12,7.2 V13 M15,6.8 V13 M18,8.5 V13.5" stroke="${escuro}" stroke-width="1.2" stroke-linecap="square"/>`,
    ),
  };

  // 6. SEGURANDO (grabbing): punho fechado em latão enquanto arrasta o tabuleiro.
  const segurando: DefinicaoDeCursor = {
    hotspot: [14, 14],
    reserva: 'grabbing',
    svg: envolverSvg(
      `<path d="M7.5,12 L9,10.5 L11.5,10.5 L12,9.8 L14.5,9.8 L15,10.3 L17.5,10.3 L18,11 L20.2,11 L21,12.2 L20.5,17.2 L18.2,20.5 L9.8,20.5 L7.2,16.8 Z" fill="${lataoClaro}" stroke="${escuro}" stroke-width="1.8" stroke-linejoin="bevel"/>`
      + `<polygon points="9.8,20.5 18.2,20.5 18.2,23.5 16.8,24.3 11.2,24.3 9.8,23.5" fill="${lataoEscuro}" stroke="${escuro}" stroke-width="1.6" stroke-linejoin="bevel"/>`
      + `<path d="M11.5,10.5 V14.8 M14.8,10.3 V14.8 M17.8,11 V14.8" stroke="${escuro}" stroke-width="1.2" stroke-linecap="square"/>`,
    ),
  };

  // 7. REDIMENSIONAR (nwse-resize): seta dupla diagonal chanfrada para o canto do Sandbox.
  const redimensionar: DefinicaoDeCursor = {
    hotspot: [14, 14],
    reserva: 'nwse-resize',
    svg: envolverSvg(
      `<polygon points="5,5 12.5,5 10.1,7.4 20.6,17.9 23,15.5 23,23 15.5,23 17.9,20.6 7.4,10.1 5,12.5" fill="${lataoClaro}" stroke="${escuro}" stroke-width="1.6" stroke-linejoin="bevel"/>`,
    ),
  };

  return {
    padrao,
    acao,
    texto,
    bloqueado,
    arrastar,
    segurando,
    redimensionar,
  };
}

/** Formata uma definição como valor pronto para a propriedade CSS `cursor`. */
export function valorCssDoCursor(cursor: DefinicaoDeCursor): string {
  const [x, y] = cursor.hotspot;
  return `url("data:image/svg+xml,${encodeURIComponent(cursor.svg)}") ${x} ${y}, ${cursor.reserva}`;
}

/** Escreve todas as variáveis `--cursor-*` no `<html>`, antes do primeiro render. */
export function aplicarCursores(doc: Document = document): void {
  const cursores = construirCursores();
  const raiz = doc.documentElement.style;
  for (const [nome, def] of Object.entries(cursores) as Array<[NomeDeCursor, DefinicaoDeCursor]>) {
    raiz.setProperty(`--cursor-${nome}`, valorCssDoCursor(def));
  }
}
