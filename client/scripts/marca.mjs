/**
 * A MARCA, GERADA DA FONTE (`npm run marca`).
 *
 * O favicon é um arquivo solto em `public/` e não pode importar componente —
 * mas também não pode ser um segundo desenho. Este script lê a geometria de
 * `src/art/marcaCaminhos.ts` (o mesmo módulo que `art/Logotipo.tsx` usa, pelo
 * mesmo pipeline do app: Vite em `middlewareMode` + `ssrLoadModule`) e escreve
 * `public/favicon.svg`. Marca em dois lugares é a §3.2 do `CLAUDE.md` em forma
 * de desenho, e `art/marca.test.ts` falha se o arquivo gerado divergir.
 *
 *   npm run marca            → regrava public/favicon.svg
 *   npm run marca -- --olho  → escreve também a folha da marca em client/arte/
 *                              (tamanhos, silhueta e lockup), para olhar
 *   npm run marca -- --loja  → rasteriza os ícones de loja em client/arte/loja/
 *
 * Os ícones da loja NÃO são versionados de propósito: a fase 7.8 existe para
 * tirar raster do repositório, e ícone de loja é entregável de publicação, não
 * asset do app — o app usa o SVG. São gerados sob demanda, do mesmo vetor.
 */
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_CLIENTE = resolve(AQUI, '..');

/* Os tamanhos que as lojas pedem, e para quê. 1024 é a Apple (sem alfa),
   512/192 são o Play e o manifest da PWA, 180 é o apple-touch-icon. */
const TAMANHOS_DE_LOJA = [1024, 512, 192, 180, 32, 16];

async function main() {
  const olho = process.argv.includes('--olho');
  const loja = process.argv.includes('--loja');

  const servidor = await createServer({
    root: RAIZ_CLIENTE,
    configFile: resolve(RAIZ_CLIENTE, 'vite.config.ts'),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'warn',
  });

  let svg;
  let folha = null;
  let fundoDaLoja = null;
  try {
    const { faviconSvg } = await servidor.ssrLoadModule('/src/art/marcaCaminhos.ts');
    const { PEDRA, LATAO } = await servidor.ssrLoadModule('/src/art/tokens.ts');
    svg = faviconSvg(PEDRA[800], LATAO);
    fundoDaLoja = PEDRA[900];

    if (olho) {
      const { MarcaHexum, Logotipo } = await servidor.ssrLoadModule('/src/art/Logotipo.tsx');
      folha = montarFolha({ MarcaHexum, Logotipo });
    }
  } finally {
    await servidor.close();
  }

  const destino = resolve(RAIZ_CLIENTE, 'public/favicon.svg');
  await writeFile(destino, svg, 'utf8');
  console.log(`favicon: ${destino} (${svg.length} bytes)`);

  if (folha) {
    const saida = resolve(RAIZ_CLIENTE, 'arte');
    await mkdir(saida, { recursive: true });
    const caminho = resolve(saida, 'marca.html');
    await writeFile(caminho, folha, 'utf8');
    console.log(`folha da marca: ${caminho}`);
  }

  if (loja) await rasterizarLoja(svg, fundoDaLoja);
}

/**
 * Os ícones de loja, do MESMO vetor. Loja quer PNG quadrado e opaco — alfa no
 * canto é recusa na App Store e vira moldura branca no Play —, então o campo
 * hexagonal vai sobre um quadrado de `PEDRA[900]`, a 82% da tela: é a margem
 * que sobrevive ao recorte redondo do Android e ao canto arredondado do iOS.
 *
 * Rasteriza no Chromium do ambiente (o mesmo de `npm run cliques`), porque um
 * conversor de SVG como dependência do projeto seria peso novo para um passo
 * que roda uma vez por release.
 */
async function rasterizarLoja(svg, fundo) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const saida = resolve(RAIZ_CLIENTE, 'arte/loja');
  await mkdir(saida, { recursive: true });

  const navegador = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    for (const lado of TAMANHOS_DE_LOJA) {
      const pagina = await navegador.newPage({
        viewport: { width: lado, height: lado },
        deviceScaleFactor: 1,
      });
      await pagina.setContent(
        `<!doctype html><meta charset="utf-8"><style>
           html,body{margin:0;width:100%;height:100%;background:${fundo}}
           body{display:grid;place-items:center}
           svg{width:82%;height:82%;display:block}
         </style>${svg}`,
      );
      const arquivo = resolve(saida, `hexum-${lado}.png`);
      await pagina.screenshot({ path: arquivo, omitBackground: false });
      await pagina.close();
      console.log(`loja: ${arquivo}`);
    }
  } finally {
    await navegador.close();
  }
}

function montarFolha({ MarcaHexum, Logotipo }) {
  const r = (el) => renderToStaticMarkup(el);
  const tamanhos = [128, 64, 32, 20];
  const fila = (conteudo) => `<div class="linha">${conteudo}</div>`;
  const marcas = tamanhos
    .map((t) => `<figure><figcaption>${t}px</figcaption>${r(React.createElement(MarcaHexum, { tamanho: t }))}</figure>`)
    .join('');
  const silhuetas = tamanhos
    .map((t) => `<figure><figcaption>${t}px</figcaption>${r(React.createElement(MarcaHexum, { tamanho: t, chapada: true }))}</figure>`)
    .join('');
  const lockups = [440, 280, 160]
    .map((w) => `<figure><figcaption>${w}px</figcaption>${r(React.createElement(Logotipo, { largura: w }))}</figure>`)
    .join('');

  return `<!doctype html><meta charset="utf-8"><title>A marca</title>
<style>
  @font-face { font-family: 'Cinzel'; font-weight: 700;
    src: url('../src/assets/fontes/cinzel-latin-700.woff2') format('woff2'); }
  body { background:#2B3038; color:#E8E4DC; font-family:system-ui,sans-serif; margin:0; padding:24px; }
  h2 { font-size:12px; letter-spacing:.2em; text-transform:uppercase; color:#8E9AA8; }
  .linha { display:flex; align-items:flex-end; gap:28px; flex-wrap:wrap; }
  .claro { background:#F2F5F8; padding:16px; }
  figure { margin:0; display:flex; flex-direction:column; align-items:center; gap:6px; }
  figcaption { font-size:11px; color:#8E9AA8; }
  section { margin-bottom:28px; }
</style>
<section><h2>A marca</h2>${fila(marcas)}</section>
<section><h2>Silhueta (o teste de §11)</h2>${fila(`<div class="claro linha">${silhuetas}</div>`)}</section>
<section><h2>O lockup</h2>${fila(lockups)}</section>`;
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
