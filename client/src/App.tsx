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
import { LobbyPage } from './ui/LobbyPage';
import { useBot } from './hooks/useBot';
import { useMultiplayer } from './hooks/useMultiplayer';
import { useGameStore } from './store/gameStore';
import { translations } from './ui/translations';
import { useAuth } from './hooks/useAuth';
import { LoginPage } from './ui/LoginPage';
import { useEffect } from 'react';
import { motion } from 'framer-motion';
import './index.css';
import { Fundo } from './art/Fundo';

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
  const isCardDetailsVisible = useGameStore(s => s.isCardDetailsVisible);
  const toggleCardDetails = useGameStore(s => s.toggleCardDetails);
  const selectedHex = useGameStore(s => s.selectedHex);
  const selectedCard = useGameStore(s => s.selectedCard);
  const triggerEndTurn = useGameStore(s => s.triggerEndTurn);
  const sandboxMode = useGameStore(s => s.sandboxMode);
  const isAiThinking = useGameStore(s => s.isAiThinking);
  const isPvP = useGameStore(s => s.isPvP);
  const isMatchStarted = useGameStore(s => s.isMatchStarted);
  const language = useGameStore(s => s.language);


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
      <div className="fixed inset-0 z-[300] flex flex-col items-center justify-center bg-[#0a0d12]">
        <div className="relative w-16 h-16 mb-4">
          <div className="absolute inset-0 border-4 border-amber-500/20 rounded-full" />
          <div className="absolute inset-0 border-4 border-t-amber-500 rounded-full animate-spin" />
        </div>
        <p className="text-amber-500/80 font-black text-xs uppercase tracking-widest animate-pulse">{translations[language].loading}</p>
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
          embaixo, e os dois botões flutuantes (atalhos e feedback) moram em
          `bottom-16`/`bottom-4` à esquerda, com `z-50`: cobriam a regra da
          carta. Em cima a carta ainda fica à altura do olho e a coluna
          esquerda deixa de ter duas coisas disputando o mesmo canto. */}
      <div className="absolute md:top-20 md:left-4 md:w-80 z-40 pointer-events-none">
        <div className="pointer-events-auto">
          <CardDetailsUI />
        </div>
      </div>

      {/* CAMADA 4: Mão de Cartas — Bottom Tray */}
      <div className="fixed bottom-0 left-0 right-0 z-20 pointer-events-none" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {/* Gradiente de fundo para integração visual */}
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/80 via-black/40 to-transparent pointer-events-none md:hidden" />
        <div className={`
          relative flex justify-center md:justify-end p-2 md:p-4 pointer-events-auto transition-all duration-400
          ${(selectedHex || selectedCard || !isHandVisible) ? 'max-md:opacity-0 max-md:translate-y-20 max-md:pointer-events-none' : 'opacity-100 translate-y-0'}
        `}>
          <HandUI />
        </div>
      </div>



      {phase === 'GAME_OVER' && <GameOverUI />}

      {/* CAMADA 6: FABs Mobile — Stack vertical no canto direito */}
      {currentView === 'PLAY' && (
        <div className="sm:hidden fixed right-3 z-50 pointer-events-auto flex flex-col gap-3" style={{ bottom: 'calc(100px + env(safe-area-inset-bottom, 0px))' }}>
          {/* Botão Passar Turno (principal) */}
          {!sandboxMode && isMyTurn && !isAiThinking && phase === 'MAIN_PHASE' && (
            <button 
              onClick={triggerEndTurn}
              className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 border-2 border-blue-400/60 text-white shadow-[0_4px_20px_rgba(59,130,246,0.5)] active:scale-90 transition-all flex items-center justify-center"
              title={translations[language].passTurnTitle}
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          )}
          {/* Toggle Cartas */}
          <button 
            onClick={toggleHand}
            className={`w-11 h-11 rounded-full border-2 shadow-[0_4px_15px_rgba(0,0,0,0.8)] transition-all flex items-center justify-center ${isHandVisible ? 'bg-blue-600 border-blue-400 text-white' : 'bg-slate-900/90 border-slate-700 text-slate-400'}`}
            title={translations[language].toggleCards}
          >
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </button>
          {/* Toggle Inspeção */}
          <button 
            onClick={toggleCardDetails}
            className={`w-11 h-11 rounded-full border-2 shadow-[0_4px_15px_rgba(0,0,0,0.8)] transition-all flex items-center justify-center ${isCardDetailsVisible ? 'bg-purple-600 border-purple-400 text-white' : 'bg-slate-900/90 border-slate-700 text-slate-400'}`}
            title={translations[language].toggleInspect}
          >
            <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        </div>
      )}

      {/* Atalhos: sem um botão, só quem já sabe que existem os descobre. */}
      <motion.button
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.5 }}
        whileHover={{ opacity: 1, scale: 1.05 }}
        onClick={() => useGameStore.getState().toggleShortcutHelp()}
        title={translations[language].shortcuts}
        aria-label={translations[language].shortcuts}
        // Canto inferior ESQUERDO, empilhado acima do botão de feedback: à
        // direita ele caía em cima da última carta da mão, que ocupa toda a
        // faixa de baixo a partir do meio da tela.
        className="fixed bottom-16 left-4 z-50 p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg shadow-xl pointer-events-auto items-center gap-2 group transition-all hidden md:flex"
      >
        <span className="text-lg">⌨️</span>
        <span className="text-[10px] text-white/70 group-hover:text-white font-bold tracking-widest uppercase">
          {translations[language].shortcuts}
        </span>
      </motion.button>

      {/* Botão de Feedback Flutuante (Beta - Desktop only) */}
      <motion.button
        initial={{ opacity: 0, left: 16 }}
        animate={{ 
          opacity: 0.5, 
          left: (selectedHex || selectedCard) ? 352 : 16 
        }}
        whileHover={{ opacity: 1, scale: 1.05 }}
        onClick={() => window.open('https://forms.gle/c9ReRbd2SAc5dggr7', '_blank')}
        className="fixed bottom-4 z-50 p-2 bg-black/50 backdrop-blur-md border border-white/10 rounded-lg shadow-xl pointer-events-auto flex items-center gap-2 group transition-all hidden md:flex"
      >
        <span className="text-lg">📩</span>
        <span className="text-[10px] text-white/70 group-hover:text-white font-bold tracking-widest uppercase hidden md:block">Feedback Beta</span>
      </motion.button>
    </div>
  );
}

export default App;
