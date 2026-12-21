/**
 * A MARCA, GERADA DA FONTE (`npm run marca`).
 *
 * O favicon, o manifest, o cartão Open Graph (`og.png`) e o `apple-touch-icon`
 * são arquivos soltos em `public/` e não podem importar componentes — mas
 * também não podem ser um segundo desenho. Este script lê a geometria de
 * `src/art/marcaCaminhos.ts` e os tokens de `src/art/tokens.ts` (o mesmo
 * pipeline do app: Vite em `middlewareMode` + `ssrLoadModule`) e escreve:
 *
 *   npm run marca            → regrava public/favicon.svg, public/manifest.webmanifest,
 *                              public/og.png (1200×630) e public/apple-touch-icon.png (180×180),
 *                              e sincroniza `<meta name="theme-color">` em client/index.html
 *   npm run marca -- --olho  → escreve também a folha da marca em client/arte/
 *                              (tamanhos, silhueta e lockup), para olhar
 *   npm run marca -- --loja  → rasteriza os ícones de loja em client/arte/loja/
 *
 * ATENÇÃO sobre versionamento:
 * - Os ícones de loja em `client/arte/loja/` NÃO são versionados de propósito:
 *   a fase 7.8 existe para tirar raster do repositório, e ícone de loja é
 *   entregável de publicação, não asset do app — o app usa o SVG.
 * - Já `client/public/og.png` e `client/public/apple-touch-icon.png` PRECISAM
 *   ficar em `public/` e no git, porque o site os serve diretamente para
 *   WhatsApp/Discord/Twitter e para "Adicionar à Tela de Início" no iOS.
 */
import { createServer } from 'vite';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const execFileAsync = promisify(execFile);

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_CLIENTE = resolve(AQUI, '..');

/* Os tamanhos que as lojas pedem, e para quê. 1024 é a Apple (sem alfa),
   512/192 são o Play e o manifest da PWA, 180 é o apple-touch-icon. */
const TAMANHOS_DE_LOJA = [1024, 512, 192, 180, 32, 16];

/** Procura um navegador Chromium/Chrome/Edge instalado no sistema como fallback sem Playwright. */
function acharNavegadorDoSistema() {
  const candidatos = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : [
          '/usr/bin/chromium',
          '/usr/bin/chromium-browser',
          '/usr/bin/google-chrome',
        ];
  return candidatos.find((c) => existsSync(c)) ?? null;
}

/**
 * Rasteriza uma lista de `{ html, largura, altura, destino }` usando Playwright
 * quando disponível (como no CI) ou o Chromium/Chrome/Edge headless do sistema.
 */
async function rasterizarPaginas(tarefas) {
  let chromium = null;
  try {
    ({ chromium } = createRequire(import.meta.url)('playwright'));
  } catch {
    chromium = null;
  }

  if (chromium) {
    const navegador = await chromium.launch({ args: ['--no-sandbox'] });
    try {
      for (const t of tarefas) {
        const pagina = await navegador.newPage({
          viewport: { width: t.largura, height: t.altura },
          deviceScaleFactor: 1,
        });
        await pagina.setContent(t.html, { waitUntil: 'load' });
        await pagina.evaluate(() => document.fonts?.ready);
        await pagina.screenshot({ path: t.destino, omitBackground: false });
        await pagina.close();
        console.log(`png: ${t.destino} (${t.largura}×${t.altura})`);
      }
    } finally {
      await navegador.close();
    }
    return true;
  }

  const binario = acharNavegadorDoSistema();
  if (!binario) {
    console.warn('aviso: nem Playwright nem Chrome/Edge encontrados — PNGs não foram regravados.');
    return false;
  }

  const dirTemp = await mkdtemp(resolve(tmpdir(), 'hexum-marca-'));
  try {
    for (let i = 0; i < tarefas.length; i++) {
      const t = tarefas[i];
      const htmlPath = resolve(dirTemp, `pagina-${i}.html`);
      await writeFile(htmlPath, t.html, 'utf8');
      await execFileAsync(binario, [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${t.largura},${t.altura}`,
        `--screenshot=${t.destino}`,
        pathToFileURL(htmlPath).href,
      ]);
      console.log(`png: ${t.destino} (${t.largura}×${t.altura})`);
    }
  } finally {
    await rm(dirTemp, { recursive: true, force: true });
  }
  return true;
}

function htmlIconeQuadrado(svg, fundo, lado) {
  const tamanho = Math.round(lado * 0.82);
  return `<!doctype html><meta charset="utf-8"><style>
    html,body{margin:0;width:${lado}px;height:${lado}px;background:${fundo};overflow:hidden}
    body{display:flex;align-items:center;justify-content:center}
    svg{width:${tamanho}px;height:${tamanho}px;display:block}
  </style>${svg}`;
}

async function htmlCartaoOg(lockupSvg, { fundoDe, fundoPara, textoFraco, aresta }) {
  // Embute as fontes do repositório em base64 para que o navegador headless
  // desenhe Cinzel 700 e Inter com fidelidade mesmo a partir de um HTML temporário.
  const cinzelB64 = (await readFile(resolve(RAIZ_CLIENTE, 'src/assets/fontes/cinzel-latin-700.woff2'))).toString('base64');
  const interB64 = (await readFile(resolve(RAIZ_CLIENTE, 'src/assets/fontes/inter-latin-variavel.woff2'))).toString('base64');

  return `<!doctype html><meta charset="utf-8"><style>
    @font-face {
      font-family: 'Cinzel';
      font-weight: 700;
      src: url(data:font/woff2;base64,${cinzelB64}) format('woff2');
    }
    @font-face {
      font-family: 'Inter';
      font-weight: 100 900;
      src: url(data:font/woff2;base64,${interB64}) format('woff2');
    }
    html, body {
      margin: 0;
      width: 1200px;
      height: 630px;
      overflow: hidden;
      background: radial-gradient(circle at 50% 42%, ${fundoPara} 0%, ${fundoDe} 78%);
    }
    body {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 28px;
      box-sizing: border-box;
      border: 1px solid ${aresta};
    }
    .sub {
      margin: 0;
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 24px;
      font-weight: 500;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: ${textoFraco};
    }
  </style>
  ${lockupSvg}
  <p class="sub">Estratégia tática em tabuleiro hexagonal</p>`;
}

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
  let manifesto;
  let folha = null;
  let fundoDaLoja = null;
  let lockupOg = null;
  let temaEscuro = null;
  try {
    const { faviconSvg, manifestoDaMarca } = await servidor.ssrLoadModule('/src/art/marcaCaminhos.ts');
    const { PEDRA, LATAO, TEMAS } = await servidor.ssrLoadModule('/src/art/tokens.ts');
    const { MarcaHexum, Logotipo } = await servidor.ssrLoadModule('/src/art/Logotipo.tsx');

    svg = faviconSvg(PEDRA[800], LATAO);
    fundoDaLoja = PEDRA[900];
    manifesto = manifestoDaMarca(PEDRA[900]);
    temaEscuro = TEMAS.escuro;
    lockupOg = renderToStaticMarkup(React.createElement(Logotipo, { largura: 520 }));

    if (olho) {
      folha = montarFolha({ MarcaHexum, Logotipo });
    }
  } finally {
    await servidor.close();
  }

  const destinoFavicon = resolve(RAIZ_CLIENTE, 'public/favicon.svg');
  await writeFile(destinoFavicon, svg, 'utf8');
  console.log(`favicon: ${destinoFavicon} (${svg.length} bytes)`);

  const destinoManifesto = resolve(RAIZ_CLIENTE, 'public/manifest.webmanifest');
  await writeFile(destinoManifesto, manifesto, 'utf8');
  console.log(`manifest: ${destinoManifesto} (${manifesto.length} bytes)`);

  // Sincroniza o `<meta name="theme-color">` em `client/index.html` com `PEDRA[900]`,
  // para que a cor da barra do navegador venha do mesmo token do manifesto.
  const indexPath = resolve(RAIZ_CLIENTE, 'index.html');
  const indexAtual = await readFile(indexPath, 'utf8');
  const indexAtualizado = indexAtual.replace(
    /<meta\s+name="theme-color"\s+content="[^"]*"\s*\/>/,
    `<meta name="theme-color" content="${fundoDaLoja}" />`,
  );
  if (indexAtualizado !== indexAtual) {
    await writeFile(indexPath, indexAtualizado, 'utf8');
    console.log(`theme-color atualizado em ${indexPath}: ${fundoDaLoja}`);
  }

  // `public/og.png` (1200×630) e `public/apple-touch-icon.png` (180×180):
  // gerados do mesmo vetor e versionados em `public/` porque o site os serve.
  const ogHtml = await htmlCartaoOg(lockupOg, {
    fundoDe: temaEscuro.fundoDe,
    fundoPara: temaEscuro.fundoPara,
    textoFraco: temaEscuro.molduraTextoFraco,
    aresta: temaEscuro.molduraAresta,
  });
  await rasterizarPaginas([
    {
      html: ogHtml,
      largura: 1200,
      altura: 630,
      destino: resolve(RAIZ_CLIENTE, 'public/og.png'),
    },
    {
      html: htmlIconeQuadrado(svg, fundoDaLoja, 180),
      largura: 180,
      altura: 180,
      destino: resolve(RAIZ_CLIENTE, 'public/apple-touch-icon.png'),
    },
  ]);

  if (folha) {
    const saida = resolve(RAIZ_CLIENTE, 'arte');
    await mkdir(saida, { recursive: true });
    const caminho = resolve(saida, 'marca.html');
    await writeFile(caminho, folha, 'utf8');
    console.log(`folha da marca: ${caminho}`);
  }

  if (loja) {
    const saida = resolve(RAIZ_CLIENTE, 'arte/loja');
    await mkdir(saida, { recursive: true });
    await rasterizarPaginas(
      TAMANHOS_DE_LOJA.map((lado) => ({
        html: htmlIconeQuadrado(svg, fundoDaLoja, lado),
        largura: lado,
        altura: lado,
        destino: resolve(saida, `hexum-${lado}.png`),
      })),
    );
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
