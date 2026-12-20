// ============================================================
//  art/marcaCaminhos.ts
//  A MARCA, como DADO — e numa fonte só.
//
//  O logotipo era `assets/hexum.png`: 8,9 MB de pintura raster, a última
//  dívida de asset do projeto (`CLAUDE.md` §7.2). Pior que o peso era o que
//  ele dizia: a coroa estava pintada em VERDE e ROXO, o par de cor de jogador
//  que a 7.6 aposentou. O logo da porta de entrada contradizia o tabuleiro.
//
//  Aqui ficam só os CAMINHOS, sem React e sem cor, por um motivo prático: o
//  favicon é um arquivo solto em `public/` e não pode importar componente.
//  Com a geometria em dado, o componente (`art/Logotipo.tsx`) e o gerador do
//  favicon (`scripts/marca.mjs`) leem a MESMA fonte — e há teste que falha se
//  o arquivo gerado divergir do código. Marca em dois lugares é a §3.2 do
//  `CLAUDE.md` em forma de desenho: foi assim que o Anel do Arquimago existiu
//  em cinco.
//
//  Toda aresta sai da família do hexágono: as pontas da coroa sobem e descem
//  a 60°, e os cantos da faixa são cortados a 30°, como todo canto do jogo.
// ============================================================
import { CHANFRO_TILE, pontosHexagonoChanfrado } from './tokens';

/** A caixa da marca: um quadrado de 100, com a origem no centro. */
export const MARCA_CAIXA = 100;
export const MARCA_VIEWBOX = '-50 -50 100 100';

/** O raio do campo hexagonal que segura a coroa. */
export const CAMPO_RAIO = 46;

const RAIZ3 = Math.sqrt(3);

/** O campo: o mesmo hexágono chanfrado do tile do tabuleiro. */
export function campoDaMarca(raio = CAMPO_RAIO): string {
  return pontosHexagonoChanfrado(raio, CHANFRO_TILE);
}

/**
 * A COROA, em caminho fechado.
 *
 * Cinco subidas e descidas a 60° exatos (`dy = dx * √3`) sobre uma faixa de
 * cantos cortados a 30°. É a mesma coroa do logo antigo reduzida ao que
 * sobrevive a 32px e à silhueta: três pontas e uma faixa. As catorze cabeças
 * pintadas atrás dela não sobreviviam nem a 128px.
 */
export function coroaDaMarca(escala = 1.14): string {
  const e = (n: number) => +(n * escala).toFixed(2);

  // A FAIXA: meia largura, topo e base. Os vales das pontas descem até o topo
  // dela — é o que faz a coroa ler como coroa e não como serra de montanha.
  const meia = 27, faixaTopo = 8, faixaBase = 23;
  // Os dois cantos de baixo, cortados a 30° como todo canto do jogo.
  const perna = 5, queda = perna / RAIZ3;
  // As bases das três pontas, da esquerda para o centro (o resto é espelho).
  const vale = 11;

  // Cada ponta sobe a 60° dos dois lados: a altura sai da base, não do gosto.
  const apice = (de: number, ate: number): [number, number] => {
    const meioX = (de + ate) / 2;
    return [meioX, faixaTopo - ((ate - de) / 2) * RAIZ3];
  };
  const esquerda = apice(-meia, -vale);
  const centro = apice(-vale, vale);

  // Centraliza na vertical entre o ápice central e a base da faixa.
  const desloca = -(centro[1] + faixaBase) / 2;
  const y = (n: number) => e(n + desloca);

  return [
    `M ${e(-meia + perna)},${y(faixaBase)}`,
    `L ${e(-meia)},${y(faixaBase - queda)}`,
    `L ${e(-meia)},${y(faixaTopo)}`,
    `L ${e(esquerda[0])},${y(esquerda[1])}`,
    `L ${e(-vale)},${y(faixaTopo)}`,
    `L ${e(centro[0])},${y(centro[1])}`,
    `L ${e(vale)},${y(faixaTopo)}`,
    `L ${e(-esquerda[0])},${y(esquerda[1])}`,
    `L ${e(meia)},${y(faixaTopo)}`,
    `L ${e(meia)},${y(faixaBase - queda)}`,
    `L ${e(meia - perna)},${y(faixaBase)}`,
    'Z',
  ].join(' ');
}

/** O deslocamento vertical que `coroaDaMarca` aplica, para o vazio acompanhar. */
function deslocamentoDaCoroa(): number {
  const meia = 27, faixaTopo = 8, faixaBase = 23, vale = 11;
  const apiceCentral = faixaTopo - vale * RAIZ3;
  void meia;
  return -(apiceCentral + faixaBase) / 2;
}

/**
 * O VAZIO da faixa: um hexágono, e um só.
 *
 * É buraco (`fillRule="evenodd"`), não mancha escura por cima — a mesma regra
 * dos glifos de unidade (`CLAUDE.md` §4). Buraco sobrevive à silhueta, à
 * impressão e a quem não enxerga matiz; mancha só existe enquanto houver cor.
 */
export function vazioDaMarca(escala = 1.14): string {
  const e = (n: number) => +(n * escala).toFixed(2);
  const d = deslocamentoDaCoroa();

  // A RANHURA da faixa: o que diz "isto é um aro", e não a base de uma serra
  // de montanha. Pontas cortadas a 30°, como todo canto do jogo.
  const meia = 22, topo = 10.6, base = 13.4, perna = (13.4 - 10.6) / RAIZ3;
  const ranhura = [
    `M ${e(-meia + perna)},${e(topo + d)}`,
    `L ${e(meia - perna)},${e(topo + d)}`,
    `L ${e(meia)},${e(base + d)}`,
    `L ${e(-meia)},${e(base + d)}`,
    'Z',
  ].join(' ');

  // A JOIA: um hexágono, porque no Hexum tudo que é pedra é hexágono.
  const raio = 4.4, cy = 18.4;
  const joia: string[] = [];
  for (let i = 0; i < 6; i++) {
    const rad = (Math.PI / 180) * (60 * i - 30);
    joia.push(`${e(raio * Math.cos(rad))},${e(cy + d + raio * Math.sin(rad))}`);
  }
  return `${ranhura} M ${joia.join(' L ')} Z`;
}

/**
 * O FAVICON, em texto — a mesma marca, para um arquivo que não pode importar
 * componente. `npm run marca` escreve isto em `public/favicon.svg`, e
 * `art/marca.test.ts` falha se o versionado divergir.
 *
 * Fundo opaco de propósito: ícone de aba aparece sobre o cromo do navegador,
 * que é claro num tema e escuro no outro — transparente, a coroa de latão some
 * no claro. E sem `prefers-color-scheme`: o Safari não lê media query dentro
 * de favicon, e um ícone que existe num navegador e não no outro é pior do
 * que um ícone só.
 */
export function faviconSvg(pedra: string, latao: { claro: string; escuro: string }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARCA_VIEWBOX}" width="100" height="100">
  <title>Hexum</title>
  <polygon points="${campoDaMarca()}" fill="${pedra}" stroke="${latao.escuro}" stroke-width="3" stroke-linejoin="round"/>
  <path d="${coroaDaMarca()} ${vazioDaMarca()}" fill-rule="evenodd" fill="${latao.claro}"/>
</svg>
`;
}

/**
 * O MANIFESTO PWA (`client/public/manifest.webmanifest`), gerado da mesma
 * fonte de tokens (`PEDRA[900]`). Aparência em dois lugares é aparência que
 * diverge: `npm run marca` escreve este arquivo e `art/marca.test.ts` cobra
 * que ele bata com o token.
 */
export function manifestoDaMarca(corDeFundo: string): string {
  const manifesto = {
    name: 'Hexum',
    short_name: 'Hexum',
    description: 'Jogo de estratégia tática por turnos em tabuleiro hexagonal de 37 casas.',
    start_url: '/',
    display: 'standalone',
    background_color: corDeFundo,
    theme_color: corDeFundo,
    icons: [
      {
        src: '/favicon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  };
  return `${JSON.stringify(manifesto, null, 2)}\n`;
}
