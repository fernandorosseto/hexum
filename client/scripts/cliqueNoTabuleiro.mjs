// ============================================================
//  cliqueNoTabuleiro.mjs — `npm run cliques`
//
//  UMA pergunta, e nenhum olho responde: as 37 casas do tabuleiro recebem
//  clique? Painel fixo que atravessa a tela com `pointer-events-auto` cobre
//  casa sem pintar um pixel sobre ela, e o sintoma não é erro nenhum — é o
//  clique não chegar ao motor. Sem recusa no log, sem erro no console, sem
//  teste unitário possível: jsdom não faz layout.
//
//  Foi assim que a faixa da mão comeu a fileira de baixo INTEIRA no desktop
//  — a fileira do Rei do p1 —, e com ela invocar ao lado do próprio Rei.
//
//  Como funciona: para cada casa, `document.elementFromPoint` no centro dela
//  tem que devolver a PRÓPRIA casa. Qualquer outra coisa é uma camada por
//  cima. Roda em dois tamanhos de tela, porque o desktop e o celular montam
//  a moldura de forma diferente.
//
//  Uso:  npm run build && npm run preview   (noutro terminal)
//        npm run cliques [url]
//
//  Precisa do Playwright e de um Chromium (`npx playwright install chromium`).
//  Não é dependência do projeto de propósito: é ferramenta de verificação,
//  como a folha de contato, e o CI roda lint, typecheck e testes.
// ============================================================
const url = process.argv[2] ?? 'http://127.0.0.1:4173/';

// `createRequire` e não `import`: a resolução CJS enxerga Playwright
// instalado fora do projeto (NODE_PATH), e ele NÃO é dependência daqui.
import { createRequire } from 'node:module';

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Playwright não encontrado. Instale com: npx playwright install chromium');
  process.exit(2);
}

const TELAS = [
  { nome: 'desktop', viewport: { width: 1400, height: 900 } },
  { nome: 'laptop', viewport: { width: 1024, height: 700 } },
  { nome: 'tablet', viewport: { width: 820, height: 1180 } },
  { nome: 'celular', viewport: { width: 390, height: 844 } },
];

const cobertas = (page) => page.evaluate(() => {
  const fora = [];
  for (const casa of document.querySelectorAll('g.cursor-pointer[data-casa]')) {
    const id = casa.getAttribute('data-casa');
    const caixa = casa.getBoundingClientRect();
    const x = caixa.x + caixa.width / 2;
    const y = caixa.y + caixa.height / 2;
    let no = document.elementFromPoint(x, y);
    let quem = 'nada';
    while (no) {
      const dela = no.getAttribute?.('data-casa');
      if (dela) { quem = `casa ${dela}`; break; }
      if (no.tagName === 'BUTTON') { quem = `botão "${(no.textContent || '').trim().slice(0, 20)}"`; break; }
      if (no.getAttribute?.('data-carta')) { quem = `carta ${no.getAttribute('data-carta')}`; break; }
      if (no === document.body) break;
      no = no.parentElement;
    }
    if (quem !== `casa ${id}`) fora.push({ casa: id, cobertaPor: quem });
  }
  return fora;
});

const navegador = await chromium.launch({ args: ['--no-sandbox'] });
let falhou = false;

for (const tela of TELAS) {
  const page = await navegador.newPage({ viewport: tela.viewport, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const pular = page.locator('button', { hasText: /^(Skip|Pular)$/ });
  if (await pular.count()) { await pular.first().click(); await page.waitForTimeout(400); }

  await page.locator('button', { hasText: /Start Battle|Começar Batalha/ }).first().click();
  await page.waitForTimeout(2400);

  const casas = await page.locator('g.cursor-pointer[data-casa]').count();
  const problemas = await cobertas(page);

  if (casas !== 37) {
    console.error(`✗ ${tela.nome}: ${casas} casas desenhadas, esperava 37`);
    falhou = true;
  }
  if (problemas.length) {
    falhou = true;
    console.error(`✗ ${tela.nome}: ${problemas.length} casa(s) sem clique`);
    for (const p of problemas) console.error(`    ${p.casa} coberta por ${p.cobertaPor}`);
  } else {
    console.log(`✓ ${tela.nome}: as ${casas} casas recebem clique`);
  }
  await page.close();
}

await navegador.close();
process.exit(falhou ? 1 : 0);
