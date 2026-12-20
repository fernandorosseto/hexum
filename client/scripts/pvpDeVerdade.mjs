// ============================================================
//  scripts/pvpDeVerdade.mjs — `npm run pvp`
//
//  O PvP contra um Firestore DE VERDADE (o emulador), com dois navegadores
//  de verdade, cada um com o seu login anônimo.
//
//  Por que existe: era o único caminho do jogo que ninguém nunca tinha
//  percorrido inteiro. Os testes de regra rodam contra o emulador, mas sem
//  cliente. Os testes de unidade rodam o cliente, mas sem rede. No vão entre
//  os dois mora tudo o que só quebra em rede — `onSnapshot` que coalesce
//  escritas, transação que perde a corrida, regra que recusa um `update` que
//  no papel passava, e o acordo de semente que depende de um lado ver o campo
//  que o outro escreveu.
//
//  Roda dentro de `firebase emulators:exec`, que garante Firestore e Auth no
//  ar e aplica o `firestore.rules` versionado — as MESMAS regras que vão para
//  produção.
// ============================================================

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { setTimeout as espera } from 'node:timers/promises';

// `createRequire` e não `import`, pelo mesmo motivo de `cliqueNoTabuleiro.mjs`:
// a resolução CJS enxerga Playwright instalado fora do projeto (NODE_PATH), e
// ele NÃO é dependência daqui.
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  console.error('Playwright não encontrado. Instale com: npx playwright install chromium');
  process.exit(2);
}

const URL_BASE = 'http://127.0.0.1:4173/';
const TEMPO_LIMITE = 45_000;

const linhas = [];
let falhas = 0;

function conta(ok, texto, detalhe = '') {
  linhas.push(`${ok ? '✓' : '✗'} ${texto}${detalhe ? ` — ${detalhe}` : ''}`);
  if (!ok) falhas++;
}

// ── o servidor ────────────────────────────────────────────
async function subirPreview() {
  // `--host 127.0.0.1` não é zelo: sem ele o Vite escuta em `localhost`, e
  // `localhost` NÃO quer dizer a mesma coisa em toda máquina. Onde há IPv6 (o
  // runner do GitHub) ele resolve para `::1`; onde não há (o contêiner em que
  // isto foi escrito) resolve para `127.0.0.1`. O `fetch` abaixo bate num
  // endereço fixo, então numa das duas máquinas os dois lados falavam de
  // lugares diferentes — e o teste passava aqui e estourava lá. Com o endereço
  // CRAVADO, quem sobe e quem procura concordam em qualquer lugar.
  const proc = spawn(
    'npm',
    ['run', 'preview', '--workspace', 'client', '--', '--port', '4173', '--host', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  // E a saída do filho é GUARDADA. Ela era canalizada e jogada fora, então
  // "o preview não subiu" era tudo o que se sabia: foi preciso baixar o log do
  // CI para descobrir que a mensagem que explicava o caso nunca tinha sido
  // impressa. Ler os canos também impede o filho de travar quando o buffer do
  // sistema enche, que é a outra metade do mesmo descuido.
  let saida = '';
  proc.stdout.on('data', pedaco => { saida += pedaco; });
  proc.stderr.on('data', pedaco => { saida += pedaco; });

  // 60s e não 30: um runner frio é mais lento que esta máquina, e espera curta
  // demais vira falha intermitente — que é pior que falha, porque não ensina.
  const ate = Date.now() + 60_000;
  while (Date.now() < ate) {
    // Morreu? Não adianta esperar os 60s para contar a mesma história.
    if (proc.exitCode !== null) break;
    try {
      const r = await fetch(URL_BASE);
      if (r.ok) return proc;
    } catch { /* ainda subindo */ }
    await espera(300);
  }

  proc.kill();
  throw new Error(
    `o preview não respondeu em ${URL_BASE} (saiu com ${proc.exitCode ?? 'nada'})\n`
    + `--- saída do preview ---\n${saida.trim() || '(silêncio)'}`,
  );
}

// ── um jogador ────────────────────────────────────────────
async function abrirJogador(browser, nome) {
  // Contexto próprio: localStorage e IndexedDB separados, então cada um ganha
  // o SEU login anônimo. Uma aba só daria o mesmo uid para os dois, e o host
  // não pode ser o guest (`lobby.hostId === guestId` é recusado).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const erros = [];
  page.on('console', m => { if (m.type() === 'error') erros.push(`[${nome}] ${m.text()}`); });
  page.on('pageerror', e => erros.push(`[${nome}] ${e.message}`));

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await espera(900);
  for (const texto of ['Fechar', 'Close']) {
    const b = page.locator(`button:has-text("${texto}")`).first();
    if (await b.count() && await b.isVisible()) { await b.click(); break; }
  }
  await page.keyboard.press('Escape');
  await espera(300);
  return { nome, ctx, page, erros };
}

const estadoDe = (page) => page.evaluate(() => window.__hexum.estado());

/**
 * Clica onde o DEDO clicaria, por coordenada.
 *
 * A peça é `pointer-events-none` de propósito — quem recebe clique é o tile
 * embaixo dela —, então `locator.click()` numa peça fica eternamente
 * "retrying": o Playwright vê o polígono do tile interceptando e acha que a
 * página não está pronta. É a mesma armadilha que `npm run cliques` existe
 * para cobrar, vista do outro lado.
 */
async function clicarNoCentro(page, locator) {
  const caixa = await locator.boundingBox();
  if (!caixa) return false;
  await page.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  return true;
}

async function irParaSala(j) {
  await j.page.locator('button', { hasText: /amigo|Friend/i }).first().click();
  await espera(600);
}

async function esperarTabuleiro(j) {
  await j.page.waitForFunction(
    () => window.__hexum?.estado?.().isMatchStarted === true,
    null,
    { timeout: TEMPO_LIMITE },
  );
  await j.page.waitForSelector('[data-casa]', { timeout: TEMPO_LIMITE });
  await espera(600);
}

// ── a partida ─────────────────────────────────────────────
const preview = await subirPreview();
const browser = await chromium.launch({ args: ['--no-sandbox'] });

try {
  const host = await abrirJogador(browser, 'host');
  const guest = await abrirJogador(browser, 'guest');

  // Os dois precisam ser sessões REAIS, senão o Firestore recusa tudo e o
  // diagnóstico que acabamos de escrever aparece em vez do botão.
  for (const j of [host, guest]) {
    const s = await estadoDe(j.page);
    conta(s != null, `${j.nome}: a janela de inspeção responde`);
  }

  // ── passo 1: o host cria a sala e publica só o compromisso ──
  await irParaSala(host);
  const aviso = host.page.locator('[data-pvp-indisponivel]');
  if (await aviso.count()) {
    conta(false, 'host: o PvP se diz indisponível',
      await aviso.getAttribute('data-pvp-indisponivel'));
    throw new Error('sem PvP, não há o que testar');
  }
  conta(true, 'host: a sala oferece CRIAR SALA (sessão real, Firebase no ar)');

  // `.last()` e não `.first()`: a ABA e o BOTÃO têm o mesmo rótulo, e a aba
  // já está selecionada — clicar nela é um no-op silencioso. Foi assim que a
  // primeira versão deste teste passou vinte minutos "esperando o código".
  await host.page.locator('button', { hasText: /criar sala|create room/i }).last().click();
  await host.page.waitForSelector('h2', { timeout: TEMPO_LIMITE });
  await espera(800);
  const codigo = (await host.page.locator('h2').first().innerText()).trim();
  conta(/^[A-Z2-9]{6}$/.test(codigo), 'host: a sala nasceu com um código de 6 letras', codigo);

  // ── passo 2: o guest entra com o código ──
  await irParaSala(guest);
  await guest.page.locator('button', { hasText: /^entrar$|^join$/i }).first().click();
  await espera(400);
  await guest.page.locator('input').first().fill(codigo);
  await guest.page.locator('button', { hasText: /entrar na sala|join room|^entrar$|^join$/i }).last().click();

  // ── passo 3: o host revela, os dois conferem e montam a partida ──
  await esperarTabuleiro(host);
  await esperarTabuleiro(guest);
  conta(true, 'os dois chegaram ao tabuleiro — o acordo de semente fechou');

  const sHost = await estadoDe(host.page);
  const sGuest = await estadoDe(guest.page);

  conta(sHost.matchId === sGuest.matchId,
    'a MESMA semente montou as duas partidas', `${sHost.matchId} / ${sGuest.matchId}`);
  conta(sHost.myRole === 'p1' && sGuest.myRole === 'p2',
    'cada um sabe de que lado está', `${sHost.myRole} / ${sGuest.myRole}`);

  for (const lado of ['p1', 'p2']) {
    const a = sHost.players[lado].hand.join(',');
    const b = sGuest.players[lado].hand.join(',');
    conta(a === b, `a mão do ${lado} é a mesma nos dois clientes`, a === b ? a : `${a} ≠ ${b}`);
    const da = sHost.players[lado].deck.join(',');
    const db = sGuest.players[lado].deck.join(',');
    conta(da === db, `o baralho do ${lado} é o mesmo nos dois clientes`,
      da === db ? `${sHost.players[lado].deck.length} cartas` : 'DIVERGIU');
  }
  conta(
    JSON.stringify(sHost.boardUnits) === JSON.stringify(sGuest.boardUnits),
    'as peças em campo são as mesmas nos dois clientes',
    `${Object.keys(sHost.boardUnits).length} peças`,
  );

  // ── a primeira jogada atravessa a rede ──
  const antes = Object.values(sHost.boardUnits).filter(u => u.playerId === 'p1').length;
  // Procura uma peça do host que tenha para onde ir. O Rei na ponta da cunha
  // tem UMA casa de invocação e nenhuma de movimento em boa parte dos turnos,
  // então tentar a primeira peça da lista é jogar na sorte.
  let casa = null;
  for (const pecaCasa of await host.page.locator('[data-dono="p1"]').evaluateAll(
    ns => ns.map(n => n.getAttribute('data-casa')),
  )) {
    await clicarNoCentro(host.page, host.page.locator(`g[data-casa="${pecaCasa}"]`).first());
    await espera(600);
    if (await host.page.locator('[data-realce="movimento"]').count() > 0) break;
    await host.page.keyboard.press('Escape');
    await espera(250);
  }
  const destino = host.page.locator('[data-realce="movimento"]').first();
  const temDestino = await destino.count() > 0;
  conta(temDestino, 'host: a peça escolhida acendeu casa de movimento');

  let jogadaChegou = false;
  if (temDestino) {
    casa = await destino.getAttribute('data-casa');
    await clicarNoCentro(host.page, destino);
    await espera(1800);

    const depoisHost = await estadoDe(host.page);
    const posHost = Object.values(depoisHost.boardUnits)
      .filter(u => u.playerId === 'p1')
      .map(u => `${u.position.q},${u.position.r}`).sort().join(' ');

    try {
      await guest.page.waitForFunction(
        (esperado) => {
          const s = window.__hexum.estado();
          const pos = Object.values(s.boardUnits)
            .filter(u => u.playerId === 'p1')
            .map(u => `${u.position.q},${u.position.r}`).sort().join(' ');
          return pos === esperado;
        },
        posHost,
        { timeout: TEMPO_LIMITE },
      );
      jogadaChegou = true;
    } catch { /* o conta() abaixo relata */ }

    conta(jogadaChegou, `a jogada do host chegou ao guest pela rede`, `destino ${casa}`);
    conta(
      Object.values(depoisHost.boardUnits).filter(u => u.playerId === 'p1').length === antes,
      'ninguém se multiplicou no caminho',
    );
  }

  // ── a IDA E VOLTA: a vez vira, e o guest joga de volta ──
  //  Este é o passo que importa de verdade. Uma jogada só do host provaria
  //  metade: o `syncAction` do store dispara para quem TEM a vez ou acabou de
  //  passá-la, então o caminho de volta passa por outro ramo do código.
  if (jogadaChegou) {
    // No desktop quem passa o turno é o PASS/PASSAR do HUD; o botão flutuante
    // com "Passar Turno" é `sm:hidden`, só existe no celular.
    const passarTurno = (j) =>
      j.page.locator('button', { hasText: /^(passar|pass)$/i }).last().click();
    const esperarVez = (j, quem) => j.page.waitForFunction(
      (q) => window.__hexum.estado().currentTurnPlayerId === q,
      quem, { timeout: TEMPO_LIMITE },
    );

    await passarTurno(host);
    let virou = true;
    try {
      await esperarVez(host, 'p2');
      await esperarVez(guest, 'p2');
    } catch { virou = false; }
    conta(virou, 'o host passou o turno e os DOIS viram a vez virar para o p2');

    if (virou) {
      // Agora o guest joga, e o host tem que ver. É o sentido contrário.
      let casaGuest = null;
      for (const pecaCasa of await guest.page.locator('[data-dono="p2"]').evaluateAll(
        ns => ns.map(n => n.getAttribute('data-casa')),
      )) {
        await clicarNoCentro(guest.page, guest.page.locator(`g[data-casa="${pecaCasa}"]`).first());
        await espera(600);
        if (await guest.page.locator('[data-realce="movimento"]').count() > 0) break;
        await guest.page.keyboard.press('Escape');
        await espera(250);
      }
      const destinoGuest = guest.page.locator('[data-realce="movimento"]').first();
      if (await destinoGuest.count() > 0) {
        casaGuest = await destinoGuest.getAttribute('data-casa');
        await clicarNoCentro(guest.page, destinoGuest);
        await espera(1800);

        const posGuest = Object.values((await estadoDe(guest.page)).boardUnits)
          .filter(u => u.playerId === 'p2')
          .map(u => `${u.position.q},${u.position.r}`).sort().join(' ');

        let voltou = true;
        try {
          await host.page.waitForFunction((esperado) => {
            const pos = Object.values(window.__hexum.estado().boardUnits)
              .filter(u => u.playerId === 'p2')
              .map(u => `${u.position.q},${u.position.r}`).sort().join(' ');
            return pos === esperado;
          }, posGuest, { timeout: TEMPO_LIMITE });
        } catch { voltou = false; }
        conta(voltou, 'a jogada do guest voltou ao host pela rede', `destino ${casaGuest}`);
      } else {
        conta(false, 'guest: nenhuma peça dele tinha para onde ir');
      }

      // E o estado inteiro ainda bate, depois de dois turnos de rede.
      const fimHost = await estadoDe(host.page);
      const fimGuest = await estadoDe(guest.page);
      conta(
        JSON.stringify(fimHost.boardUnits) === JSON.stringify(fimGuest.boardUnits),
        'depois da ida e da volta, o tabuleiro é o MESMO nos dois clientes',
        `turno ${fimHost.turnNumber}/${fimGuest.turnNumber}`,
      );

      // ── retomada após F5 (Plano B) ──
      // Recarrega a aba do guest no meio da partida: o `persist` devolve a
      // sessão da sala, o arranque lê o documento no Firestore e readota o
      // tabuleiro remoto, além de limpar `saiu: null` para o aviso sumir no host.
      // `load` e não `networkidle`: assim que a retomada abre o `onSnapshot`
      // do Firestore, o canal de long-polling mantém a rede ativa e
      // `networkidle` nunca dispara (a prova de que reconectou é `esperarTabuleiro`).
      await guest.page.reload({ waitUntil: 'load' });
      let guestVoltou = true;
      try {
        await esperarTabuleiro(guest);
      } catch { guestVoltou = false; }
      conta(guestVoltou, 'após F5 (reload), o guest voltou ao tabuleiro sozinho');

      if (guestVoltou) {
        const posReloadHost = await estadoDe(host.page);
        const posReloadGuest = await estadoDe(guest.page);
        conta(
          JSON.stringify(posReloadHost.boardUnits) === JSON.stringify(posReloadGuest.boardUnits),
          'depois do F5 do guest, o tabuleiro continua o MESMO nos dois clientes',
          `turno ${posReloadHost.turnNumber}/${posReloadGuest.turnNumber}`,
        );
        let avisoLimpou = true;
        try {
          await host.page.waitForFunction(
            () => document.querySelector('[data-abandono="saiu"]') === null,
            null,
            { timeout: TEMPO_LIMITE },
          );
        } catch { avisoLimpou = false; }
        conta(avisoLimpou, 'após a reconexão do guest, o aviso de saída sumiu no host');
      }

      // ── saída do adversário (Plano A) ──
      // Fecha a aba do guest no meio do turno dele: o `pagehide` escreve
      // `saiu: 'p2'` uma vez, e o host precisa enxergar `[data-abandono="saiu"]`.
      await guest.page.screenshot({ path: 'client/arte/pvp-guest.png' }).catch(() => {});
      await guest.page.close();
      let hostViuSaida = true;
      try {
        await host.page.waitForSelector('[data-abandono="saiu"]', { timeout: TEMPO_LIMITE });
      } catch { hostViuSaida = false; }
      conta(hostViuSaida, 'ao fechar a aba do guest, o host vê o aviso de saída (`data-abandono="saiu"`)');
    }
  }

  const todosOsErros = [...host.erros, ...guest.erros]
    .filter(e => !/favicon|ERR_|Failed to load resource/i.test(e));
  conta(todosOsErros.length === 0, 'nenhum erro de console',
    todosOsErros.slice(0, 4).join(' | ') || 'limpo');

  await host.page.screenshot({ path: 'client/arte/pvp-host.png' }).catch(() => {});
  if (!guest.page.isClosed()) {
    await guest.page.screenshot({ path: 'client/arte/pvp-guest.png' }).catch(() => {});
  }
} finally {
  await browser.close();
  preview.kill();
}

console.log('\n── PvP de ponta a ponta ──');
for (const l of linhas) console.log(l);
console.log(falhas === 0 ? '\nTudo passou.' : `\n${falhas} FALHA(S).`);
process.exit(falhas === 0 ? 0 : 1);
