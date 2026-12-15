import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore, MATCH_TIME_MS } from '../store/gameStore';
import { BattleLog } from './BattleLog';
import { closeLobby } from '../firebase/firestore';
import { translations } from './translations';

/** mm:ss — abaixo de 10s mostra décimos, que é quando o relógio vira o jogo. */
const formatClock = (ms: number) => {
  const total = Math.max(0, ms);
  if (total < 10_000) return (total / 1000).toFixed(1);
  const s = Math.ceil(total / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const BattleHUD: React.FC = () => {
  const currentTurnPlayerId = useGameStore(state => state.currentTurnPlayerId);
  const players = useGameStore(state => state.players);
  const triggerEndTurn = useGameStore(state => state.triggerEndTurn);
  // Turno parado no limite de mão: passar a vez não é uma opção agora.
  const isAwaitingDiscard = useGameStore(state => state.currentPhase === 'END_PHASE');
  const turnNumber = useGameStore(state => state.turnNumber);
  const setCurrentView = useGameStore(state => state.setCurrentView);
  const isAiThinking = useGameStore(state => state.isAiThinking);
  const isLogVisible = useGameStore(state => state.isLogVisible);
  const toggleLog = useGameStore(state => state.toggleLog);
  const isTimerRunning = useGameStore(state => state.isTimerRunning);
  const resetGame = useGameStore(state => state.resetGame);
  const language = useGameStore(state => state.language);
  const t = translations[language];
  
  const renderMana = (current: number, max: number) => {
    return Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className={`w-2.5 h-2.5 rounded-full border transition-all duration-300 ${
        i < current 
          ? 'bg-blue-400 border-blue-300 shadow-[0_0_6px_rgba(96,165,250,0.8)]' 
          : i < max 
            ? 'bg-slate-600 border-slate-500' 
            : 'bg-slate-900 border-slate-800'
      }`} />
    ));
  };

  const myRole = useGameStore(state => state.myRole);
  const isPvP = useGameStore(state => state.isPvP);
  const lobbyCode = useGameStore(state => state.lobbyCode);

  // No PvP o convidado joga como p2 — fixar 'p1' mostraria o relógio trocado.
  const localPlayerId = isPvP ? (myRole ?? 'p1') : 'p1';
  const foePlayerId = localPlayerId === 'p1' ? 'p2' : 'p1';
  const myTimeMs = players[localPlayerId]?.timeRemainingMs ?? MATCH_TIME_MS;
  const foeTimeMs = players[foePlayerId]?.timeRemainingMs ?? MATCH_TIME_MS;
  const activeTimeMs = currentTurnPlayerId === localPlayerId ? myTimeMs : foeTimeMs;
  const clockClass = (ms: number, ativo: boolean) =>
    ms <= 30_000
      ? (ativo ? 'text-red-500 animate-pulse' : 'text-red-500/60')
      : (ativo ? 'text-blue-400' : 'text-slate-500');
  const p1Name = useGameStore(state => state.p1Name);
  const p2Name = useGameStore(state => state.p2Name);
  const surrender = useGameStore(state => state.surrender);
  const clearLobbySession = useGameStore(state => state.clearLobbySession);
  const phase = useGameStore(state => state.currentPhase);
  const sandboxMode = useGameStore(state => state.sandboxMode);
  const lobbyId = useGameStore(state => state.lobbyId);
  
  const isMyTurn = isPvP ? (currentTurnPlayerId === myRole) : (currentTurnPlayerId === 'p1');
  const [showConfirm, setShowConfirm] = React.useState(false);

  const handleQuit = () => {
    if (phase === 'GAME_OVER') {
      if (isPvP) {
        if (lobbyId) closeLobby(lobbyId);
        clearLobbySession();
      }
      setCurrentView('MENU');
      return;
    }

    if (isPvP) {
      surrender();
      if (lobbyId) closeLobby(lobbyId);
      setTimeout(() => {
        clearLobbySession();
        setCurrentView('MENU');
      }, 500);
    } else {
      resetGame();
      setCurrentView('MENU');
    }
    setShowConfirm(false);
  };

  return (
    <div className="flex items-center gap-1 md:gap-4 w-full px-2 md:px-4 py-1 md:py-2 bg-slate-950/90 backdrop-blur-md border-b border-slate-800/60 z-20 shrink-0 relative">
      
      {/* Modal de Confirmação */}
      {showConfirm && createPortal(
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-[#0f172a]/95 border border-white/10 rounded-3xl p-8 max-w-xs w-full shadow-[0_32px_64px_rgba(0,0,0,0.8)] text-center relative overflow-hidden"
          >
            {/* Detalhe de brilho no topo */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-red-500/50 to-transparent" />

            <h3 className="text-white font-black text-xl mb-3 tracking-tight">{t.leaveBattlefield}</h3>
            <p className="text-slate-400 text-sm mb-8 leading-relaxed px-2">
              {isPvP 
                ? t.quitConfirmPvP
                : t.quitConfirmPvE}
            </p>
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={handleQuit}
                className="w-full py-4 bg-red-600 hover:bg-red-500 text-white font-black text-xs rounded-2xl shadow-[0_0_20px_rgba(220,38,38,0.3)] transition-all active:scale-95 uppercase tracking-widest"
              >
                {t.confirmExit}
              </button>
              <button 
                onClick={() => setShowConfirm(false)}
                className="w-full py-3 text-slate-500 hover:text-slate-300 font-bold text-xs transition-colors uppercase tracking-widest"
              >
                {t.backToGame}
              </button>
            </div>
          </motion.div>
        </div>,
        document.body
      )}

      {/* Topo no Mobile: Botão Voltar + Nomes/Mana */}
      <div className="w-full flex items-center justify-between md:w-auto gap-2">
        <button 
          onClick={() => {
            if (phase === 'GAME_OVER') handleQuit();
            else setShowConfirm(true);
          }}
          className="p-1 px-2 md:p-1.5 bg-slate-900/80 hover:bg-red-950/40 text-white/50 hover:text-red-400 rounded-lg border border-white/5 transition-all group flex items-center gap-1"
          title={isPvP ? t.forfeit : t.quit}
        >
          <svg className="w-3 h-3 md:w-4 md:h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span className="text-[10px] md:hidden font-bold">{isPvP ? t.forfeit : t.quit}</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-between gap-4">
        {/* Player 1 (Azul) */}
        {!sandboxMode ? (
          <div className={`flex items-center gap-2 md:gap-3 px-2 md:px-4 py-1 md:py-2 rounded-xl transition-all duration-300 ${currentTurnPlayerId === 'p1' ? 'bg-[#0b622f]/20 ring-1 ring-[#0b622f]/60' : 'opacity-50'}`}>
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-[#0b622f] to-[#084822] border-2 border-[#0b622f]/30 flex items-center justify-center text-white font-black text-[9px] md:text-xs shadow-md">P1</div>
            <div>
              <span className="text-[#a7f3d0] font-bold text-[10px] md:text-sm block leading-none">
                {isPvP ? p1Name : 'P1'} {isPvP && myRole === 'p1' && <span className="text-[7px] md:text-[8px] opacity-60 font-medium ml-1">{t.you}</span>}
              </span>
              <div className="flex gap-0.5 mt-0.5 md:mt-1">{renderMana(players['p1'].mana, players['p1'].maxMana)}</div>
            </div>
          </div>
        ) : <div className="hidden md:block w-48" />}

        {/* Centro — Turno (Ou Lab) */}
        <div className="flex flex-col items-center gap-0.5 md:gap-1">
          <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase tracking-[0.1em] md:tracking-[0.2em] whitespace-nowrap">
            {sandboxMode ? t.simulator : `${t.turn} ${turnNumber}`}
            {isPvP && lobbyCode && (
              <span className="ml-1.5 md:ml-3 text-indigo-400/60 border border-indigo-400/20 px-1 md:px-1.5 py-0.5 rounded text-[7px] md:text-[8px] tracking-widest">
                ID: {lobbyCode}
              </span>
            )}
            {!sandboxMode && isTimerRunning && (
              <span className="ml-1.5 md:ml-2 inline-flex items-center gap-1 font-mono tabular-nums">
                <span className={clockClass(myTimeMs, currentTurnPlayerId === localPlayerId)}>
                  ⏱ {formatClock(myTimeMs)}
                </span>
                <span className="text-slate-600">/</span>
                <span className={clockClass(foeTimeMs, currentTurnPlayerId !== localPlayerId)}>
                  {formatClock(foeTimeMs)}
                </span>
              </span>
            )}
          </span>
          {isAiThinking && (
            <div className="flex items-center gap-2 px-3 py-1 bg-purple-900/30 border border-purple-500/30 rounded-lg animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-ping" />
              <span className="text-[10px] font-black text-purple-300 uppercase tracking-widest">{t.aiThinking}</span>
            </div>
          )}
          {isAwaitingDiscard && (
            <div className="flex items-center gap-2 px-3 py-1 bg-amber-900/40 border border-amber-500/40 rounded-lg">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
              <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest">
                {isMyTurn ? t.discardBadge : t.waitingDiscard}
              </span>
            </div>
          )}
          {isMyTurn && !sandboxMode && !isAiThinking && !isAwaitingDiscard && (
            <button 
              onClick={triggerEndTurn}
              className="px-4 md:px-5 py-1 md:py-1.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white font-black text-[10px] md:text-sm rounded-lg shadow-[0_2px_10px_rgba(37,99,235,0.3)] transition-all active:scale-95 border border-blue-400/30"
            >
              {t.pass}
            </button>
          )}
        </div>

        {/* Lado Direito */}
        {!sandboxMode ? (
          <div className={`flex items-center gap-2 md:gap-3 px-2 md:px-4 py-1 md:py-2 rounded-xl transition-all duration-300 ${currentTurnPlayerId === 'p2' ? 'bg-[#602471]/20 ring-1 ring-[#602471]/60' : 'opacity-50'}`}>
            <div className="text-right">
              <span className="text-[#f5d0f9] font-bold text-[10px] md:text-sm block leading-none">
                {isPvP ? p2Name : 'P2'} {isPvP && myRole === 'p2' && <span className="text-[7px] md:text-[8px] opacity-60 font-medium ml-1">{t.you}</span>}
              </span>
              <div className="flex gap-0.5 mt-0.5 md:mt-1 justify-end">{renderMana(players['p2'].mana, players['p2'].maxMana)}</div>
            </div>
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-[#602471] to-[#40184b] border-2 border-[#a855f7]/30 flex items-center justify-center text-white font-black text-[9px] md:text-xs shadow-md">P2</div>
          </div>
        ) : (
          <div className="flex items-center gap-2 md:gap-3 px-2 md:px-4 py-1 md:py-2 rounded-xl bg-[#0b622f]/20 ring-1 ring-[#0b622f]/60">
            <div className="text-right">
              <span className="text-[#a7f3d0] font-bold text-[10px] md:text-sm block leading-none underline decoration-[#0b622f]/50 underline-offset-4">P1</span>
              <div className="flex gap-0.5 mt-0.5 md:mt-1 justify-end">{renderMana(players['p1'].mana, players['p1'].maxMana)}</div>
            </div>
            <div className="w-6 h-6 md:w-8 md:h-8 rounded-full bg-gradient-to-br from-[#0b622f] to-[#084822] border-2 border-[#16a34a]/30 flex items-center justify-center text-white font-black text-[9px] md:text-xs shadow-md">P1</div>
          </div>
        )}
      </div>

      {/* Container Mobile para Botão de Narração + Dropdown (Canto Direito) */}
      <div className="sm:hidden absolute top-full right-2 mt-2 flex flex-col items-end gap-2 z-30">
        <button 
          onClick={toggleLog}
          className={`
            p-3 rounded-full border-2 transition-all shadow-lg
            ${isLogVisible 
              ? 'bg-blue-600 border-blue-400 text-white scale-110 shadow-blue-500/40' 
              : 'bg-slate-900 border-slate-700 text-slate-400'
            }
          `}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>

        <AnimatePresence>
          {isLogVisible && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="w-[85vw] max-w-xs origin-top-right pointer-events-auto"
            >
              <BattleLog />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Barra de Tempo (Pavio) estilo Arena */}
      {!sandboxMode && isTimerRunning && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800 overflow-hidden">
          <div 
            className={`h-full transition-all duration-500 ease-linear ${
              activeTimeMs <= 30_000 ? 'bg-gradient-to-r from-red-600 via-orange-500 to-red-600 shadow-[0_0_8px_rgba(239,68,68,0.8)]' : 'bg-blue-500'
            }`}
            style={{ width: `${Math.max(0, Math.min(1, activeTimeMs / MATCH_TIME_MS)) * 100}%` }}
          />
        </div>
      )}
      
      {isPvP && (
        <div className="fixed bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-4 text-[8px] text-white/30 z-[100] bg-black/60 px-3 py-1 rounded-full backdrop-blur-md border border-white/10">
          <div className="flex gap-2">
            <span>ROOM: {lobbyCode}</span>
            <span>ROLE: {myRole}</span>
            <span className={currentTurnPlayerId === myRole ? 'text-green-400 font-bold' : ''}>
              TURN: {currentTurnPlayerId}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
