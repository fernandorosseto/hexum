// ============================================================
//  hooks/useMultiplayer.ts
//  Gerencia a sessão PvP: sincroniza o GameState com Firestore
//  via onSnapshot, envia ações como o jogador da vez e detecta
//  abandono do adversário sem heartbeat nem timeout automático.
// ============================================================

import { useEffect, useRef, useCallback } from 'react';
import { useGameStore } from '../store/gameStore';
import { useAuth } from './useAuth';
import {
  subscribeToLobby,
  pushGameState,
  closeLobby,
  sinalizarSaida,
  type LobbyDoc,
} from '../firebase/firestore';
import type { GameState } from 'shared';
import { shouldAcceptRemoteState } from './pvpSync';
import { semIndefinidos } from '../firebase/paraFirestore';
import { RITMO } from '../art/motion';
import { situacaoDoAdversario } from './abandonoDoAdversario';

interface UseMultiplayerOptions {
  lobbyId: string | null;
  /** 'p1' se este cliente é o host, 'p2' se é o guest */
  myRole: 'p1' | 'p2' | null;
}

/**
 * Escuta o Firestore em tempo real.
 * - Quando o oponente age: aplica o gameState recebido no store local.
 * - Quando é nossa vez e agimos: pushGameState() sobe para o Firestore.
 * - Quando fechamos a aba: grava `saiu` uma vez no `pagehide`.
 * - Quando o oponente some no turno dele: mede inatividade local (custo zero)
 *   e oferece ao jogador esperar ou encerrar.
 */
export function useMultiplayer({ lobbyId, myRole }: UseMultiplayerOptions) {
  const { user } = useAuth();
  const myUid = user?.uid ?? null;
  const setCurrentView      = useGameStore(s => s.setCurrentView);
  const currentPhase        = useGameStore(s => s.currentPhase);
  const currentTurnPlayerId = useGameStore(s => s.currentTurnPlayerId);
  const isMatchStarted      = useGameStore(s => s.isMatchStarted);
  const esperaDeAbandonoEm  = useGameStore(s => s.esperaDeAbandonoEm);

  // Ref para evitar loop: não aplicar o snapshot que nós mesmos geramos
  const lastSyncedState = useRef<string>('');
  // Referências locais do vigia de abandono (custo zero no Firestore)
  const ultimaNoticiaRef = useRef<number>(0);
  const saiuSinalizadoRef = useRef<boolean>(false);
  const saiuDispensadoRef = useRef<boolean>(false);

  const atualizarSituacaoDeAbandono = useCallback(() => {
    if (!lobbyId || !myRole) return;
    const state = useGameStore.getState();
    if (!state.isPvP || !state.isMatchStarted) return;
    const agora = Date.now();
    if (ultimaNoticiaRef.current === 0) ultimaNoticiaRef.current = agora;
    const proxima = situacaoDoAdversario({
      saiuSinalizado: saiuSinalizadoRef.current && !saiuDispensadoRef.current,
      msDesdeAUltimaNoticia: agora - ultimaNoticiaRef.current,
      ehMinhaVez: state.currentTurnPlayerId === myRole,
      partidaAcabou: state.currentPhase === 'GAME_OVER',
    });
    if (state.situacaoAdversario !== proxima) {
      state.setSituacaoAdversario(proxima);
    }
  }, [lobbyId, myRole]);

  // Reinicia o relógio local de notícia sempre que a vez vira ou a partida começa
  useEffect(() => {
    ultimaNoticiaRef.current = Date.now();
    atualizarSituacaoDeAbandono();
  }, [lobbyId, myRole, isMatchStarted, currentTurnPlayerId, atualizarSituacaoDeAbandono]);

  // Quando o jogador clica em "Esperar", zera o contador local e dispensa o
  // sinal atual até que o prazo de inatividade vença de novo ou chegue novo sinal.
  useEffect(() => {
    if (!esperaDeAbandonoEm) return;
    ultimaNoticiaRef.current = esperaDeAbandonoEm;
    if (saiuSinalizadoRef.current) {
      saiuDispensadoRef.current = true;
    }
  }, [esperaDeAbandonoEm]);

  // ── Recebe snapshot do Firestore e aplica no store local ──
  useEffect(() => {
    if (!lobbyId || !myRole) return;

    const role = myRole;
    const papelDoOutro: 'p1' | 'p2' = role === 'p1' ? 'p2' : 'p1';
    saiuSinalizadoRef.current = false;
    saiuDispensadoRef.current = false;
    ultimaNoticiaRef.current = Date.now();

    const unsub = subscribeToLobby(lobbyId, (lobby: LobbyDoc) => {
      // Sala finalizada: se a partida terminou aqui também, deixamos o jogador
      // na tela de resultado (antes os dois clientes eram jogados no menu antes
      // de o GameOverUI sequer aparecer). Só voltamos ao menu quando a sala
      // fecha sem um fim de jogo local (host saiu, sala expirou).
      if (lobby.status === 'finished') {
        if (useGameStore.getState().currentPhase !== 'GAME_OVER') {
          useGameStore.getState().clearLobbySession();
          setCurrentView('MENU');
        }
        return;
      }

      // Sinal explícito de saída do adversário (`pagehide` com `persisted === false`).
      // Se o adversário reconectou (Tarefa B) e limpou `saiu: null`, o aviso
      // some na hora e a dispensa volta a ficar armada para uma saída futura.
      const outroSaiu = lobby.saiu === papelDoOutro;
      if (outroSaiu !== saiuSinalizadoRef.current) {
        saiuSinalizadoRef.current = outroSaiu;
        if (!outroSaiu) {
          saiuDispensadoRef.current = false;
          ultimaNoticiaRef.current = Date.now();
        }
        atualizarSituacaoDeAbandono();
      }

      // Ignora o snapshot se for idêntico ao que acabamos de enviar
      const incomingJson = JSON.stringify(lobby.gameState);
      if (incomingJson === lastSyncedState.current) return;

      // Aplica apenas os campos do GameState, sem sobrescrever o papel (myRole) ou IDs de sala
      if (lobby.gameState) {
        // Sem servidor autoritativo, o adversário pode escrever qualquer coisa
        // no documento. Barramos o caso óbvio: escrita fora do turno dele e
        // snapshot que volta no tempo.
        const localState = useGameStore.getState();
        const decision = shouldAcceptRemoteState(
          {
            turnNumber: localState.turnNumber,
            currentTurnPlayerId: localState.currentTurnPlayerId,
            currentPhase: localState.currentPhase,
          },
          lobby.gameState,
          role,
        );
        if (!decision.accept) {
          console.warn('PvP: snapshot recusado —', decision.reason);
          return;
        }

        // Chegou notícia válida do adversário: reinicia a janela de inatividade.
        ultimaNoticiaRef.current = Date.now();

        const {
          matchId, turnNumber, currentPhase: remotePhase, currentTurnPlayerId: remoteTurn,
          players, boardUnits, combatLogs, winner, winReason,
        } = lobby.gameState;

        useGameStore.setState({
          matchId,
          turnNumber,
          currentPhase: remotePhase,
          currentTurnPlayerId: remoteTurn,
          players,
          boardUnits,
          combatLogs,
          winner,
          winReason,
          lastActionVfx: lobby.gameState.lastActionVfx,
          // Limpa estados de seleção local após atualização externa
          selectedHex:  null,
          selectedCard: null,
          targetHex:    null,
        });

        atualizarSituacaoDeAbandono();

        // Dispara VFX se houver um novo timestamp
        if (lobby.gameState.lastActionVfx && lobby.gameState.lastActionVfx.timestamp !== useGameStore.getState().lastActionVfx?.timestamp) {
           useGameStore.getState().triggerRemoteVfx(lobby.gameState.lastActionVfx);
        }
      }
    });

    return () => {
      unsub();
      saiuSinalizadoRef.current = false;
      saiuDispensadoRef.current = false;
      useGameStore.getState().setSituacaoAdversario('presente');
    };
  }, [lobbyId, myRole, setCurrentView, atualizarSituacaoDeAbandono]);

  // ── Sinal de saída explícito no `pagehide` (sem heartbeat) ──
  // Usamos `pagehide` com `persisted === false` (não `beforeunload`, que falha
  // no iOS Safari, e não `visibilitychange`, que daria falso positivo toda vez
  // que a pessoa troca de app no celular).
  useEffect(() => {
    if (!lobbyId || !myRole || !isMatchStarted || currentPhase === 'GAME_OVER') return;

    const aoSair = (event: PageTransitionEvent) => {
      if (event.persisted) return;
      sinalizarSaida(lobbyId, myRole).catch(err =>
        console.warn('PvP: falha ao sinalizar saída:', err),
      );
    };

    window.addEventListener('pagehide', aoSair);
    return () => window.removeEventListener('pagehide', aoSair);
  }, [lobbyId, myRole, isMatchStarted, currentPhase]);

  // ── Vigia local de inatividade (zero leituras/escritas no Firestore) ──
  useEffect(() => {
    if (!lobbyId || !myRole || !isMatchStarted || currentPhase === 'GAME_OVER') {
      useGameStore.getState().setSituacaoAdversario('presente');
      return;
    }

    const vigia = setInterval(atualizarSituacaoDeAbandono, RITMO.vigiaDeAbandono);
    return () => clearInterval(vigia);
  }, [lobbyId, myRole, isMatchStarted, currentPhase, atualizarSituacaoDeAbandono]);

  // ── Envia o estado local para o Firestore após uma ação ──
  const syncAction = useCallback(
    async (fullState: GameState) => {
      if (!lobbyId || !myUid) return;
      
      // `semIndefinidos` não é higiene: sem ele o Firestore recusa a escrita
      // INTEIRA no primeiro campo opcional que estiver indefinido (era
      // `winner`), e o adversário nunca vê a jogada. Ver `paraFirestore.ts`.
      const gameState: GameState = semIndefinidos({
        matchId:             fullState.matchId,
        turnNumber:          fullState.turnNumber,
        currentPhase:        fullState.currentPhase,
        currentTurnPlayerId: fullState.currentTurnPlayerId,
        players:             fullState.players,
        boardUnits:          fullState.boardUnits,
        combatLogs:          fullState.combatLogs || [],
        winner:              fullState.winner ?? undefined,
        winReason:           fullState.winReason ?? undefined,
        lastActionVfx:       fullState.lastActionVfx,
      });

      const stateJson = JSON.stringify(gameState);
      if (stateJson === lastSyncedState.current) return;

      lastSyncedState.current = stateJson;
      try {
        await pushGameState(lobbyId, gameState, myUid);
      } catch (err) {
        console.error('Falha ao sincronizar PvP:', err);
      }
    },
    [lobbyId, myUid]
  );

  // Ref para a função de sincronização para evitar re-inscrições desnecessárias no store
  const syncActionRef = useRef(syncAction);
  useEffect(() => {
    syncActionRef.current = syncAction;
  }, [syncAction]);

  // ── Inscrição direta no store para sincronização de saída ──
  useEffect(() => {
    if (!lobbyId || !myRole) return;

    const unsubStore = useGameStore.subscribe(
      (state) => state,
      (state, prevState) => {
        if (!state.isPvP) return;

        // Detecta mudanças no estado vital do jogo
        const hasChanged = 
          state.boardUnits !== prevState.boardUnits || 
          state.players !== prevState.players || 
          state.currentTurnPlayerId !== prevState.currentTurnPlayerId ||
          state.currentPhase !== prevState.currentPhase ||
          state.winner !== prevState.winner ||
          state.winReason !== prevState.winReason ||
          state.turnNumber !== prevState.turnNumber ||
          state.lastActionVfx?.timestamp !== prevState.lastActionVfx?.timestamp;

        if (!hasChanged) return;

        const isMyTurn = state.currentTurnPlayerId === myRole;
        const iJustPassedTurn = prevState.currentTurnPlayerId === myRole && !isMyTurn;

        if (isMyTurn || iJustPassedTurn) {
          syncActionRef.current(state);
        }
      }
    );

    return () => unsubStore();
  }, [lobbyId, myRole]);

  // ── Listener para o botão "FORÇAR SYNC" do Debug ──
  useEffect(() => {
    const handleForceSync = () => {
      lastSyncedState.current = ''; // Limpa o cache para garantir que o sync dispare
      syncActionRef.current(useGameStore.getState());
    };
    window.addEventListener('force-pvp-sync', handleForceSync);
    return () => window.removeEventListener('force-pvp-sync', handleForceSync);
  }, []);

  // ── Encerra a sala quando o jogo termina ──
  useEffect(() => {
    if (!lobbyId || currentPhase !== 'GAME_OVER') return;
    const code = useGameStore.getState().lobbyCode ?? undefined;
    closeLobby(lobbyId, code).catch(err => console.warn('Falha ao fechar a sala:', err));
  }, [lobbyId, currentPhase]);

  return { syncAction, myUid };
}
