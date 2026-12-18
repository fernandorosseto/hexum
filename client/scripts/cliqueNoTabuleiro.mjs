// ============================================================
//  cliqueNoTabuleiro.mjs — `npm run cliques`
//
//  UMA pergunta, e nenhum olho responde: o que recebe clique recebe mesmo?
//  As 37 casas do tabuleiro E as cartas da mão. Painel fixo com
//  `pointer-events-auto` cobre alvo sem pintar um pixel sobre ele, e o
//  sintoma não é erro nenhum — é o clique não chegar ao motor. Sem recusa no
//  log, sem erro no console, sem teste unitário possível: jsdom não faz
//  layout.
//
//  Foi assim que a faixa da mão comeu a fileira de baixo INTEIRA no desktop
//  — a fileira do Rei do p1 —, e com ela invocar ao lado do próprio Rei.
//
//  A mão entrou na pergunta depois, por relato de quem estava jogando no
//  celular: o botão de ATALHOS (que é de TECLADO, e só devia existir no
//  desktop) cobria o meio da PRIMEIRA carta, e a lupa dos botões flutuantes
//  cobria o topo da ÚLTIMA. Dois sintomas, a mesma forma: controle fixo por
//  cima de conteúdo clicável. A carta é medida em quatro pontos, não só no
//  centro — o que a cobria era a borda, e pelo centro ela passava.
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

/**
 * Carta da mão coberta por outra camada. Quatro pontos, não só o centro —
 * o que cobria a carta era a BORDA, e pelo centro ela passava.
 *
 * Carta rolada para fora da faixa não conta: ela está a um arrasto de
 * distância, não coberta. Por isso cada ponto é testado só se cair DENTRO da
 * parte visível da faixa.
 *
 * E a mão é um LEQUE: quando não cabem lado a lado, as cartas se sobrepõem
 * de propósito, como numa mão de verdade — a de cima é a da direita. Carta
 * tapada pela VIZINHA não é defeito; o que seria defeito é ela não sobrar
 * nenhuma faixa para o dedo. Então a pergunta vira a certa: cada carta expõe
 * um pedaço CLICÁVEL de pelo menos `ALVO_MINIMO` px, e esse pedaço responde
 * de verdade a `elementFromPoint`? Qualquer outra coisa por cima — painel,
 * botão flutuante — continua reprovando como antes.
 */
const ALVO_MINIMO = 44; // o mínimo de toque confortável, em px

const cartasCobertas = (page) => page.evaluate((ALVO_MINIMO) => {
  const fora = [];
  const faixa = document.querySelector('.mao-rolante');
  const janela = faixa ? faixa.getBoundingClientRect() : null;
  const visivel = (x, y) => !janela || (x >= janela.left && x <= janela.right && y >= janela.top && y <= janela.bottom);
  const cartas = [...document.querySelectorAll('[data-carta]')];

  cartas.forEach((carta, i) => {
    const id = carta.getAttribute('data-carta');
    const caixa = carta.getBoundingClientRect();
    if (caixa.width < 4 || caixa.height < 4) return;

    // Quanto desta carta a VIZINHA de cima deixa à mostra.
    const vizinha = cartas[i + 1]?.getBoundingClientRect();
    const exposto = vizinha ? Math.min(caixa.width, vizinha.left - caixa.left) : caixa.width;
    if (exposto < ALVO_MINIMO) {
      fora.push({ carta: id, ponto: 'faixa exposta', cobertaPor: `só ${Math.round(exposto)}px de alvo (mínimo ${ALVO_MINIMO})` });
      return;
    }

    // Os pontos de prova ficam DENTRO da faixa exposta, não no meio da
    // carta: no leque, o meio da carta é legitimamente da vizinha.
    const meio = caixa.left + Math.min(exposto, caixa.width) / 2;
    for (const [x, fy] of [[meio, 0.15], [meio, 0.5], [meio, 0.85], [caixa.left + 6, 0.5]]) {
      const y = caixa.y + caixa.height * fy;
      if (!visivel(x, y)) continue;
      const no = document.elementFromPoint(x, y);
      if (no && no.closest('[data-carta]') === carta) continue;
      const botao = no && no.closest('button');
      const outra = no && no.closest('[data-carta]');
      fora.push({
        carta: id,
        ponto: `x=${Math.round(x - caixa.left)}px,${Math.round(fy * 100)}%`,
        cobertaPor: botao
          ? `botão "${(botao.getAttribute('title') || botao.getAttribute('aria-label') || botao.textContent || '?').trim().slice(0, 24)}"`
          : outra ? `carta ${outra.getAttribute('data-carta')} (leque fora de ordem)`
          : (no ? no.tagName : 'nada'),
      });
      break;
    }
  });
  return fora;
}, ALVO_MINIMO);

/**
 * A faixa da mão cabe na tela?
 *
 * `overflow-x-auto` não rola nada enquanto a faixa se dimensiona pelo
 * CONTEÚDO: ela só transborda. Medido com quatro cartas numa tela de 390 —
 * faixa de 416px, `scrollWidth === clientWidth`, 13px para fora de cada lado.
 * Com a mão cheia a primeira e a última carta sairiam do alcance do dedo, sem
 * rolagem possível.
 */
const maoCabe = (page) => page.evaluate(() => {
  const faixa = document.querySelector('.mao-rolante');
  if (!faixa) return { erro: 'faixa da mão não encontrada' };
  const caixa = faixa.getBoundingClientRect();
  return {
    foraDaTela: Math.round(Math.max(0, -caixa.left) + Math.max(0, caixa.right - innerWidth)),
    rola: faixa.scrollWidth > faixa.clientWidth,
    transborda: faixa.scrollWidth > faixa.clientWidth && faixa.clientWidth > innerWidth,
  };
});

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
  const naMao = await page.locator('[data-carta]').count();
  const cartasForaDeAlcance = await cartasCobertas(page);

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

  if (!naMao) {
    console.error(`✗ ${tela.nome}: nenhuma carta na mão — a verificação da mão não rodou`);
    falhou = true;
  } else if (cartasForaDeAlcance.length) {
    falhou = true;
    console.error(`✗ ${tela.nome}: ${cartasForaDeAlcance.length} carta(s) da mão sem clique`);
    for (const c of cartasForaDeAlcance) {
      console.error(`    ${c.carta} coberta por ${c.cobertaPor} em ${c.ponto}`);
    }
  } else {
    console.log(`✓ ${tela.nome}: as ${naMao} cartas da mão recebem clique`);
  }

  const faixa = await maoCabe(page);
  if (faixa.erro) {
    console.error(`✗ ${tela.nome}: ${faixa.erro}`);
    falhou = true;
  } else if (faixa.foraDaTela > 0) {
    console.error(`✗ ${tela.nome}: a faixa da mão passa ${faixa.foraDaTela}px da tela em vez de rolar`);
    falhou = true;
  } else {
    console.log(`✓ ${tela.nome}: a faixa da mão cabe na tela${faixa.rola ? ' (e rola)' : ''}`);
  }
  await page.close();
}

await navegador.close();
process.exit(falhou ? 1 : 0);
