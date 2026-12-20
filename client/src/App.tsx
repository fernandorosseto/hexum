import { HexMap } from './board/HexMap';
import { BattleHUD } from './ui/BattleHUD';
import { HandUI } from './ui/HandUI';
import { BattleLog } from './ui/BattleLog';
import { CardDetailsUI } from './ui/CardDetailsUI';
import { ShortcutHelp } from './ui/ShortcutHelp';
import { DeckBuilder } from './ui/DeckBuilder';
import { HowToPlay } from './ui/HowToPlay';
import { SandboxUI } from './ui/SandboxUI';
import { MainMenu } from './ui/MainMenu';
import { GameOverUI } from './ui/GameOverUI';
import { AvisoDeAbandono } from './ui/AvisoDeAbandono';
import { LobbyPage } from './ui/LobbyPage';
import { useBot } from './hooks/useBot';
import { useMultiplayer } from './hooks/useMultiplayer';
import { useGameStore } from './store/gameStore';
import { translations } from './ui/translations';
import { useAuth } from './hooks/useAuth';
import { LoginPage } from './ui/LoginPage';
import { useEffect, useRef } from 'react';
import { obterSala, limparSaida, closeLobby } from './firebase/firestore';
import { situacaoDoAcordo } from './firebase/acordoDeSala';
import { lerSementeHost, apagarSementeHost } from './firebase/sementeLocal';
import { decidirRetomadaDePvp } from './hooks/retomadaDePvp';
import './index.css';
import { Fundo } from './art/Fundo';
import { BrilhoDeBorda } from './animations';
import { LATAO, TIPO, ESPACO, VEU } from './art/tokens';
import { varTema } from './art/tema';
import { Rotulo } from './ui/Tipografia';
import { BotaoFlutuante } from './ui/BotaoFlutuante';
import { IconeTeclado } from './art/Icone';
import { Girando } from './ui/Girando';

/*
 * Onde a coluna de botões flutuantes começa, medida do fundo da tela.
 *
 * Era `100px`, e a carta da mão tem 131px de altura: a lupa ficava por cima
 * do TOPO da última carta e comia o clique dela. Mesmo defeito da faixa da mão
 * que cobria as quatro casas do Rei (§4) — controle fixo por cima de conteúdo
 * que recebe clique, sem pintar um pixel que denuncie. Aqui a conta é a carta
 * (131) mais o `p-2` da bandeja (8) mais um vão (17), e `npm run cliques`
 * confere as duas coisas: as 37 casas E as cartas da mão.
 */
const ALTURA_DA_MAO = 'calc(156px + env(safe-area-inset-bottom, 0px))';

function App() {
  const { user, loading } = useAuth();
  useBot();

  const lobbyId = useGameStore(s => s.lobbyId);
  const myRole = useGameStore(s => s.myRole);
  useMultiplayer({ lobbyId, myRole });

  const currentTurnPlayerId = useGameStore(s => s.currentTurnPlayerId);
  const phase = useGameStore(s => s.currentPhase);
  const currentView = useGameStore(s => s.currentView);
  const isHandVisible = useGameStore(s => s.isHandVisible);
  const toggleHand = useGameStore(s => s.toggleHand);
  const isCardDetailsExpanded = useGameStore(s => s.isCardDetailsExpanded);
  const toggleCardDetails = useGameStore(s => s.toggleCardDetails);
  const selectedHex = useGameStore(s => s.selectedHex);
  const selectedCard = useGameStore(s => s.selectedCard);
  /**
   * A carta aberta no celular SOBE do rodapé até a metade da tela, e os três
   * botões flutuantes moram justamente ali — em `z-50`, contra o `z-40` do
   * detalhe. Ficavam por cima do nome e da janela da carta. Enquanto ela está
   * aberta eles saem: a carta se fecha tocando nela mesma, e o ✕ larga a
   * seleção inteira.
   */
  const detalheAberto = isCardDetailsExpanded && !!(selectedHex || selectedCard);
  const triggerEndTurn = useGameStore(s => s.triggerEndTurn);
  const sandboxMode = useGameStore(s => s.sandboxMode);
  const isAiThinking = useGameStore(s => s.isAiThinking);
  const isPvP = useGameStore(s => s.isPvP);
  const isMatchStarted = useGameStore(s => s.isMatchStarted);
  const language = useGameStore(s => s.language);

  // ── Retomada automática de PvP no arranque (Plano B2–B4) ──
  // Roda uma vez por `uid` autenticado: se havia uma sala PvP salva no
  // `persist` antes de um F5 ou recarregamento em segundo plano no celular,
  // faz UMA leitura (`getDoc`) e decide se retoma ou descarta.
  const retomadaVerificadaParaUid = useRef<string | null>(null);
  useEffect(() => {
    if (loading || !user) return;
    if (retomadaVerificadaParaUid.current === user.uid) return;
    retomadaVerificadaParaUid.current = user.uid;

    const estado = useGameStore.getState();
    // Se já estamos dentro de uma partida em andamento, nada a retomar.
    if (!estado.isPvP || !estado.lobbyId || !estado.myRole || estado.isMatchStarted) return;

    const idDaSala = estado.lobbyId;
    const codigoDaSala = estado.lobbyCode;
    const papelGuardado = estado.myRole;
    let cancelado = false;

    void (async () => {
      try {
        const sala = await obterSala(idDaSala);
        if (cancelado) return;

        const decisao = decidirRetomadaDePvp({
          sessao: {
            lobbyId: idDaSala,
            lobbyCode: codigoDaSala,
            myRole: papelGuardado,
            isPvP: true,
          },
          uid: user.uid,
          sala,
          sementeHostLocal: lerSementeHost(idDaSala),
        });

        const store = useGameStore.getState();

        if (decisao.acao === 'retomar') {
          if (decisao.limparSaiu) {
            limparSaida(idDaSala).catch(err =>
              console.warn('PvP: falha ao limpar sinal de saída na retomada:', err),
            );
          }
          apagarSementeHost(idDaSala);
          store.setLobbySession(idDaSala, sala?.code || codigoDaSala || '', decisao.papel);
          store.setPlayerNames(sala?.hostName || 'Jogador 1', sala?.guestName || 'Jogador 2');
          // Adoção ÚNICA e deliberada do `gameState` remoto fora de
          // `shouldAcceptRemoteState` (Plano B4): na retomada pós-F5 o
          // documento remoto é a verdade, mesmo que o turno local guardado
          // esteja empatado. A partir daqui o `onSnapshot` assume com o guarda.
          store.retomarEstadoPvpRemoto(decisao.gameState);
          return;
        }

        if (decisao.acao === 'retomarPorAcordo' && sala) {
          const passo = await situacaoDoAcordo(sala);
          if (cancelado) return;
          if (passo.situacao === 'pronto') {
            if (decisao.limparSaiu) {
              limparSaida(idDaSala).catch(err =>
                console.warn('PvP: falha ao limpar sinal de saída na retomada:', err),
              );
            }
            apagarSementeHost(idDaSala);
            store.setLobbySession(idDaSala, sala.code || codigoDaSala || '', decisao.papel);
            store.setPlayerNames(sala.hostName, sala.guestName || 'Jogador 2');
            store.iniciarPartidaPvp(passo.semente);
            store.setCurrentView('PVP');
            return;
          }
          apagarSementeHost(idDaSala);
          store.clearLobbySession();
          store.setAvisoRetomadaPvp('acordoIrrecuperavel');
          return;
        }

        if (decisao.acao === 'aguardarAcordo' && sala) {
          if (decisao.limparSaiu) {
            limparSaida(idDaSala).catch(err =>
              console.warn('PvP: falha ao limpar sinal de saída na retomada:', err),
            );
          }
          store.setLobbySession(idDaSala, decisao.codigo, decisao.papel);
          store.setPlayerNames(sala.hostName, sala.guestName || 'Jogador 2');
          useGameStore.setState({ retomandoAcordo: true });
          store.setCurrentView('PVP');
          return;
        }

        if (decisao.acao === 'descartar') {
          if (decisao.fecharSala) {
            closeLobby(idDaSala, codigoDaSala ?? undefined).catch(err =>
              console.warn('PvP: falha ao fechar sala irrecuperável:', err),
            );
          }
          apagarSementeHost(idDaSala);
          store.clearLobbySession();
          if (decisao.motivo !== 'semSessaoGuardada') {
            store.setAvisoRetomadaPvp(decisao.motivo);
          }
        }
      } catch (err) {
        console.error('PvP: falha ao verificar retomada da sala —', err);
      }
    })();

    return () => { cancelado = true; };
  }, [loading, user]);


  // Relógio de xadrez. O tick é só uma amostragem: quem conta o tempo é o
  // delta de Date.now() dentro de `tickClock`, então um intervalo atrasado
  // (aba em segundo plano, busca da IA bloqueando a thread) não perde tempo.
  useEffect(() => {
    if (currentView === 'MENU' || sandboxMode) return;
    const ticker = setInterval(() => useGameStore.getState().tickClock(), 500);
    return () => clearInterval(ticker);
  }, [currentView, sandboxMode]);

  useEffect(() => {
    document.documentElement.lang = language === 'pt' ? 'pt-BR' : 'en';
  }, [language]);

  if (loading) {
    return (
      <div
        className="fixed inset-0 z-[300] flex flex-col items-center justify-center"
        style={{ background: varTema('moldura'), gap: ESPACO.lg }}
      >
        <Girando size={64} />
        <Rotulo tamanho={TIPO.micro} style={{ color: LATAO.claro }}>
          {translations[language].loading}
        </Rotulo>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onAuthenticated={() => {}} />;
  }

  const isMyTurn = isPvP ? (currentTurnPlayerId === myRole) : (currentTurnPlayerId === 'p1');

  // Se estiver no MENU, renderiza apenas o MainMenu — mais o "Como Jogar",
  // que é JUSTAMENTE a tela em que ele precisa aparecer na primeira visita.
  // Ele morava abaixo, junto do tabuleiro, e este `return` cedo o levava
  // embora: o painel só existia depois de a partida começar.
  if (currentView === 'MENU') {
    return <><MainMenu /><HowToPlay /></>;
  }

  if (currentView === 'DECK') {
    return <DeckBuilder />;
  }

  // Se estiver no modo PVP mas a partida ainda não começou, mostra o Lobby
  if (currentView === 'PVP' && !isMatchStarted) {
    return <LobbyPage />;
  }

  return (
    <div className="w-screen h-[100dvh] relative overflow-hidden bg-transparent">
      {/* O fundo: gradiente + vinheta + trama vetorial, no lugar da foto. */}
      <Fundo />


      {/* CAMADA 0: Tabuleiro fullscreen (ocupa TODA a tela) */}
      <HexMap />
      <BrilhoDeBorda />
      <ShortcutHelp />
      <HowToPlay />

      {/* CAMADA 1: HUD Compacto (topo, sobreposto) */}
      <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none">
        <div className="pointer-events-auto">
          <BattleHUD />
        </div>
      </div>

      {/* CAMADA 6: Sandbox Controls (sobreposto) - Apenas no modo SANDBOX */}
      {currentView === 'SANDBOX' && <SandboxUI />}

      {/* CAMADA 2: BattleLog (Apenas Desktop) */}
      <div className="hidden md:block absolute top-20 right-4 w-64 z-20 pointer-events-auto">
        <BattleLog />
      </div>

      {/* CAMADA 3: Detalhes da Carta (Independente)
          No ALTO da coluna esquerda, espelhando o BattleLog à direita. Ficava
          embaixo, e o botão flutuante de atalhos mora em `bottom-4` à
          esquerda, com `z-50`: cobria a regra da carta. Em cima a carta ainda
          fica à altura do olho e a coluna esquerda deixa de ter duas coisas
          disputando o mesmo canto. */}
      <div className="absolute lg:top-20 lg:left-4 lg:w-80 z-40 pointer-events-none">
        <div className="pointer-events-auto">
          <CardDetailsUI />
        </div>
      </div>

      {/* CAMADA 4: Mão de Cartas — Bottom Tray */}
      <div className="fixed bottom-0 left-0 right-0 z-20 pointer-events-none" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {/* Gradiente de fundo para integração visual */}
        {/* O véu da mão no celular: a carta precisa se ler por cima do
            tabuleiro, e o degradê é o que separa os dois sem moldura. */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 pointer-events-none md:hidden"
          style={{ background: `linear-gradient(to top, ${VEU.base}, ${VEU.fraco}, transparent)` }}
        />
        {/*
          A FAIXA DA MÃO NÃO RECEBE CLIQUE — só a mão recebe.
          Ela atravessa a tela de ponta a ponta, mas no desktop a mão fica
          encostada à direita (`md:justify-end`): a metade vazia da faixa
          ficava por cima das QUATRO casas da fileira de baixo do tabuleiro e
          engolia o clique delas. É a fileira do Rei do p1, então o que sumia
          era invocar ao lado do próprio Rei, selecionar o próprio Rei e
          atacar quem chegasse até lá — sem recusa nenhuma no log, porque o
          clique nunca chegava ao motor. Medido no navegador: as casas
          (-3,3), (-2,3), (-1,3) e (0,3) devolviam a faixa em
          `elementFromPoint`, e no celular (uma coluna) nenhuma devolvia.
        */}
        <div className={`
          relative flex justify-center md:justify-end p-2 md:p-4 pointer-events-none transition-all duration-400 max-md:w-full
          ${(selectedHex || selectedCard || !isHandVisible) ? 'max-md:opacity-0 max-md:translate-y-20' : 'opacity-100 translate-y-0'}
        `}>
          {/* `max-md:w-full min-w-0`: sem isso a faixa da mão se dimensiona
              pelo CONTEÚDO, e aí `overflow-x-auto` não rola nada — ela só
              transborda. Medido com quatro cartas numa tela de 390: faixa de
              416px, `scrollWidth === clientWidth`, 13px para fora de cada
              lado. Com a mão cheia (cinco cartas) seriam 63px de cada lado, e
              a primeira e a última carta ficariam fora do alcance do dedo, sem
              rolagem possível. */}
          <div className={`pointer-events-auto max-md:w-full max-md:min-w-0 ${(selectedHex || selectedCard || !isHandVisible) ? 'max-md:pointer-events-none' : ''}`}>
            <HandUI />
          </div>
        </div>
      </div>



      <AvisoDeAbandono />
      {phase === 'GAME_OVER' && <GameOverUI />}

      {/* CAMADA 6: FABs Mobile — Stack vertical no canto direito.
          Eram AZUL (passar turno, e azul é a cor do p1) e ROXO (inspeção, o
          roxo antigo do p2): cor de jogador usada para falar de BOTÃO. Hoje
          ligado é latão e desligado é pedra, como o resto do chrome. */}
      {currentView === 'PLAY' && !detalheAberto && (
        <div className="sm:hidden fixed right-3 z-50 pointer-events-auto flex flex-col gap-3" style={{ bottom: ALTURA_DA_MAO }}>
          {!sandboxMode && isMyTurn && !isAiThinking && phase === 'MAIN_PHASE' && (
            <BotaoFlutuante
              lado={56}
              aceso
              onClick={triggerEndTurn}
              title={translations[language].passTurnTitle}
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </BotaoFlutuante>
          )}
          {/* "Ver a mão" quer dizer VER A MÃO: a faixa também se esconde
              quando há carta ou casa escolhida, então o botão larga a escolha
              antes de abrir. Sem isso ele não fazia nada enquanto uma carta
              estava na mão do jogador, que é justamente quando se quer trocar
              de carta. */}
          <BotaoFlutuante
            aceso={isHandVisible}
            onClick={() => {
              if (!isHandVisible || selectedCard || selectedHex) {
                useGameStore.setState({ selectedCard: null, selectedHex: null });
                if (!isHandVisible) toggleHand();
                return;
              }
              toggleHand();
            }}
            title={translations[language].toggleCards}
          >
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </BotaoFlutuante>
          <BotaoFlutuante
            aceso={isCardDetailsExpanded}
            onClick={toggleCardDetails}
            title={translations[language].toggleInspect}
          >
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </BotaoFlutuante>
        </div>
      )}

      {/* Atalhos: sem um botão, só quem já sabe que existem os descobre.
          Canto inferior ESQUERDO, porque à direita ele caía em cima da última
          carta da mão. O ⌨️ virou desenho pelo mesmo motivo do ⚔ e do ♥ (§4):
          emoji é fonte de terceiro, e sai colorido numa fonte e chapado em
          outra.

          Era o de CIMA de dois: embaixo dele morava um "Feedback Beta" que
          abria o formulário do Google. Dentro da partida ele não tinha o que
          fazer — ninguém para de jogar para responder formulário, e ele ainda
          escorregava 336px para a direita quando o painel de detalhe abria na
          mesma coluna, que é movimento sem informação nenhuma. O link continua
          no MENU, onde a pessoa está entre partidas: no alto no desktop e
          debaixo de "Como jogar" no celular. */}
      <BotaoFlutuante
        barra
        className="fixed bottom-4 left-4 z-50 pointer-events-auto hidden md:flex"
        onClick={() => useGameStore.getState().toggleShortcutHelp()}
        title={translations[language].shortcuts}
        aria-label={translations[language].shortcuts}
      >
        <IconeTeclado size={16} />
        <span style={{
          fontFamily: TIPO.familia.texto, fontSize: 10,
          fontWeight: TIPO.peso.display, textTransform: 'uppercase',
          letterSpacing: TIPO.rastreio.largo,
        }}>
          {translations[language].shortcuts}
        </span>
      </BotaoFlutuante>

    </div>
  );
}

export default App;
