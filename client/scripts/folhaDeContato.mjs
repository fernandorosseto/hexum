/**
 * FOLHA DE CONTATO — o olho oficial do projeto (`npm run arte`).
 *
 * Monta todos os glifos de unidade lado a lado, nos três tamanhos que importam
 * (96 / 32 / 20px), em esmalte dos dois jogadores e em silhueta preta chapada.
 * É o terceiro teste do `Design_Visual.md` §11, e é o único que não se
 * automatiza: o veredito é do olho, não de uma asserção.
 *
 * Por que um script e não um teste: "duas peças se confundem a 32px" não é uma
 * afirmação que o Vitest sabe checar. O que o teste garante é a FIAÇÃO (toda
 * classe desenha, nada crava cor, o tamanho sai certo) — `art/arte.test.tsx` e
 * `art/folhaDeContato.test.ts` cuidam disso. Aqui se produz a imagem.
 *
 * Como ele lê os glifos: Vite em `middlewareMode` + `ssrLoadModule`, ou seja,
 * EXATAMENTE o mesmo pipeline do app (mesmo tsconfig, mesmos plugins, mesmo
 * alias de `shared`). Nada de segunda cópia do desenho, e nada de parser de
 * TSX caseiro — trocar um caminho em `art/UnitGlyph.tsx` muda a folha na hora.
 *
 *   npm run arte                     → escreve HTML + PNG em client/arte/
 *   npm run arte -- --saida /tmp/x   → escolhe o diretório
 *   npm run arte -- --sem-png        → só o HTML (não precisa de Chromium)
 *
 * A saída é descartável e fica fora do git (ver .gitignore): quem versiona
 * raster de arte reabre a dívida 2 do CLAUDE.md.
 */

import { createServer } from 'vite';
import { renderToStaticMarkup } from 'react-dom/server';
import React from 'react';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_CLIENTE = resolve(AQUI, '..');

/** Os três tamanhos de §11: o da ficha, o da mão, o do badge. */
export const TAMANHOS = [96, 32, 20];

function lerArgumentos(argv) {
  const i = argv.indexOf('--saida');
  return {
    saida: i >= 0 && argv[i + 1] ? resolve(argv[i + 1]) : resolve(RAIZ_CLIENTE, 'arte'),
    png: !argv.includes('--sem-png'),
  };
}

/**
 * Uma medalha, do jeito que o tabuleiro desenha: disco de esmalte com aro
 * claro e o glifo em `PEDRA[50]` ocupando ~62% do diâmetro.
 *
 * Os números vêm de `board/UnitSprite.tsx` (rBase = 70/90 do HEX_SIZE, glifo =
 * 1,24 × rBase, aro = 6/90). Reproduzidos aqui em fração do lado, porque a
 * folha não tem HEX_SIZE: é a mesma proporção, em outra escala.
 */
function medalha({ Glifo, lado, esmalte, tokens, Aro }) {
  const { PEDRA } = tokens;
  // As proporções são as de `board/UnitSprite.tsx`, em fração do lado: a
  // medalha é 2 × rBase, o glifo 1,24 × rBase (ou seja, 62% do diâmetro) e o
  // aro 6/90 do HEX_SIZE, que é 3/70 do raio.
  const raio = lado / 2;
  const aro = Math.max(1, lado * (6 / 140));
  const ladoDoGlifo = lado * 0.62;
  const off = (lado - ladoDoGlifo) / 2;
  const id = `g-${esmalte.base.slice(1)}-${lado}`;
  const dentes = Aro
    ? renderToStaticMarkup(
        React.createElement(Aro, { raio: raio - aro / 2, cor: esmalte.claro, espessura: aro }),
      )
    : '';

  return `<svg width="${lado}" height="${lado}" viewBox="${-raio} ${-raio} ${lado} ${lado}" xmlns="http://www.w3.org/2000/svg" overflow="visible">
  <defs>
    <linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${esmalte.base}"/>
      <stop offset="100%" stop-color="${esmalte.escuro}"/>
    </linearGradient>
  </defs>
  <circle cx="0" cy="0" r="${raio - aro / 2}" fill="url(#${id})" stroke="${esmalte.claro}" stroke-width="${aro}"/>
  ${dentes}
  <g transform="translate(${off - raio}, ${off - raio})" color="${PEDRA[50]}">${renderToStaticMarkup(React.createElement(Glifo, { size: ladoDoGlifo }))}</g>
</svg>`;
}

/** A mesma peça em preto chapado — o teste de silhueta. */
function silhueta({ Glifo, lado }) {
  return `<span class="silhueta" style="color:#000">${renderToStaticMarkup(
    React.createElement(Glifo, { size: lado })
  )}</span>`;
}

/** Monta o HTML inteiro. Exportado para o teste conferir o que ele promete. */
export function montarHtml({ classes, glifos, tokens, Aro, cartas, glifosDeCarta }) {
  const { ESMALTE, PEDRA, LATAO, TIPO } = tokens;

  const linha = (nome) => {
    const Glifo = glifos[nome];
    const celulas = [
      ...TAMANHOS.map((lado) =>
        `<td>${medalha({ Glifo, lado, esmalte: ESMALTE.p1, tokens })}</td>`
      ),
      ...TAMANHOS.map((lado) =>
        `<td>${medalha({ Glifo, lado, esmalte: ESMALTE.p2, tokens, Aro })}</td>`
      ),
      ...TAMANHOS.map((lado) => `<td>${silhueta({ Glifo, lado })}</td>`),
    ];
    return `<tr><th>${nome}</th>${celulas.join('')}</tr>`;
  };

  const cabecalho = ['esmalte p1', 'esmalte p2', 'silhueta']
    .map((g) => `<th colspan="${TAMANHOS.length}" class="grupo">${g}</th>`)
    .join('');
  const tamanhos = [0, 1, 2]
    .flatMap(() => TAMANHOS.map((l) => `<th class="px">${l}px</th>`))
    .join('');

  /* A fila de confusão: todos a 32px, em silhueta, lado a lado. É AQUI que
     duas peças se denunciam — na linha da tabela cada uma tem rótulo ao lado
     e o olho sabe o que está vendo antes de olhar. Sem rótulo, não sabe. */
  const fila = (lado, cor) =>
    classes
      .map(
        (nome) =>
          `<span class="fila-item" style="color:${cor}">${renderToStaticMarkup(
            React.createElement(glifos[nome], { size: lado })
          )}</span>`
      )
      .join('');

  return `<!doctype html>
<meta charset="utf-8">
<title>Hexum — folha de contato</title>
<style>
  :root { color-scheme: light }
  body {
    margin: 0; padding: 32px;
    background: ${PEDRA[300]};
    color: ${PEDRA[900]};
    font: ${TIPO.corpo}px/1.5 system-ui, sans-serif;
  }
  h1 { font-size: ${TIPO.display}px; font-weight: ${TIPO.peso.display};
       letter-spacing: ${TIPO.rastreio.titulo}; text-transform: uppercase;
       color: ${LATAO.escuro}; margin: 0 0 4px }
  p.sub { margin: 0 0 24px; color: ${PEDRA[700]} }
  section { background: ${PEDRA[50]}; padding: 20px 24px; margin-bottom: 20px;
            box-shadow: 4px 6px 16px rgba(20,24,29,.22) }
  h2 { font-size: ${TIPO.titulo}px; letter-spacing: ${TIPO.rastreio.largo};
       text-transform: uppercase; margin: 0 0 12px }
  table { border-collapse: collapse }
  th, td { padding: 6px 10px; text-align: center; vertical-align: middle }
  tbody th { text-align: right; font-weight: ${TIPO.peso.forte}; white-space: nowrap }
  th.grupo { font-size: ${TIPO.micro}px; letter-spacing: ${TIPO.rastreio.largo};
             text-transform: uppercase; color: ${PEDRA[400]};
             border-bottom: 1px solid ${PEDRA[200]} }
  th.px { font-size: ${TIPO.micro}px; font-weight: ${TIPO.peso.normal}; color: ${PEDRA[400]} }
  tbody tr:nth-child(even) { background: ${PEDRA[100]} }
  .silhueta svg { display: block; margin: 0 auto }
  .fila-item { display: inline-block; margin-right: 18px }
  .fila-item:last-child { margin-right: 0 }
  .fila { padding: 12px 0; max-width: 1180px }
  p.nota { margin: -6px 0 14px; color: ${PEDRA[400]}; font-size: ${TIPO.micro}px }
  .cinza { filter: grayscale(1) }
</style>
<h1>Folha de contato</h1>
<p class="sub">Gerada de <code>client/src/art/UnitGlyph.tsx</code> — ${classes.length} classes · ${TAMANHOS.join(' / ')}px</p>

<section>
  <h2>Teste de 32px</h2>
  <table>
    <thead>
      <tr><th></th>${cabecalho}</tr>
      <tr><th></th>${tamanhos}</tr>
    </thead>
    <tbody>${classes.map(linha).join('')}</tbody>
  </table>
</section>

<section>
  <h2>Cartas — feitiços e artefatos</h2>
  <p class="nota">Eles aparecem na MÃO, lado a lado com as unidades: é ali que
  dois desenhos parecidos custam caro.</p>
  <table>
    <thead><tr><th></th>${['96px', '32px', '20px'].map((l) => `<th class="px">${l}</th>`).join('')}<th class="px">na mão</th></tr></thead>
    <tbody>${cartas
      .map((id) => {
        const G = glifosDeCarta[id];
        const celulas = TAMANHOS.map(
          (lado) => `<td>${silhueta({ Glifo: G, lado })}</td>`,
        ).join('');
        return `<tr><th>${id}</th>${celulas}<td>${medalha({
          Glifo: G, lado: 64, esmalte: ESMALTE.p1, tokens,
        })}</td></tr>`;
      })
      .join('')}</tbody>
  </table>
</section>

<section>
  <h2>Fila de confusão — silhueta, sem rótulo</h2>
  <div class="fila">${fila(32, '#000')}</div>
  <div class="fila">${fila(20, '#000')}</div>
  <h2>A mesma fila, em esmalte</h2>
  <div class="fila">${fila(32, ESMALTE.p1.base)}</div>
  <div class="fila cinza">${fila(32, ESMALTE.p1.base)}</div>
  <h2>A mão de verdade: unidades e cartas juntas, a 34px</h2>
  <div class="fila">${[
    ...classes.map((n) => glifos[n]),
    ...cartas.map((id) => glifosDeCarta[id]),
  ]
    .map((G) => `<span class="fila-item" style="color:#000">${renderToStaticMarkup(
      React.createElement(G, { size: 34 }),
    )}</span>`)
    .join('')}</div>
</section>
`;
}

async function main() {
  const { saida, png } = lerArgumentos(process.argv.slice(2));

  const servidor = await createServer({
    root: RAIZ_CLIENTE,
    configFile: resolve(RAIZ_CLIENTE, 'vite.config.ts'),
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'warn',
  });

  let html;
  try {
    const { GLIFOS_POR_CLASSE } = await servidor.ssrLoadModule('/src/art/glyphMap.ts');
    const tokens = await servidor.ssrLoadModule('/src/art/tokens.ts');
    const { AroEntalhado } = await servidor.ssrLoadModule('/src/art/AroEntalhado.tsx');
    const { GLIFOS_POR_CARTA } = await servidor.ssrLoadModule('/src/art/cardGlyphMap.ts');

    // `Mago` é apelido de `Alquimista` (CLAUDE.md §4): mesmo desenho, então
    // mostrar os dois é mostrar a mesma peça duas vezes.
    const classes = Object.keys(GLIFOS_POR_CLASSE).filter((c) => c !== 'Mago');

    html = montarHtml({
      classes,
      glifos: GLIFOS_POR_CLASSE,
      tokens,
      Aro: AroEntalhado,
      cartas: Object.keys(GLIFOS_POR_CARTA),
      glifosDeCarta: GLIFOS_POR_CARTA,
    });
  } finally {
    await servidor.close();
  }

  await mkdir(saida, { recursive: true });
  const caminhoHtml = resolve(saida, 'folha-de-contato.html');
  await writeFile(caminhoHtml, html, 'utf8');
  console.log(`HTML: ${caminhoHtml}`);

  if (!png) return;
  // `import('playwright')` só acha o pacote se ele estiver no `node_modules` do
  // projeto; instalação global (NODE_PATH) é resolvida pelo require de CJS.
  // Por isso a resolução passa por `createRequire` antes do import.
  let chromium;
  try {
    const exigir = createRequire(import.meta.url);
    const mod = await import(pathToFileURL(exigir.resolve('playwright')).href);
    ({ chromium } = mod.default ?? mod);
  } catch {
    console.log('PNG: pulado (playwright não encontrado). Abra o HTML no navegador.');
    return;
  }
  const navegador = await chromium.launch();
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    await pagina.goto(`file://${caminhoHtml}`);
    const caminhoPng = resolve(saida, 'folha-de-contato.png');
    await pagina.screenshot({ path: caminhoPng, fullPage: true });
    console.log(`PNG:  ${caminhoPng}`);
  } finally {
    await navegador.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main();
}
