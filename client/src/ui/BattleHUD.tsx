// ============================================================
//  ui/BattleHUD.tsx
//  A moldura da partida: quem é a vez, quanta mana, quanto tempo.
//
//  Três coisas que a 7.6 corrigiu aqui, e nenhuma é de gosto:
//
//  1. **O HUD dizia que o p1 era VERDE e o p2 ROXO** (`#0b622f`, `#602471`)
//     enquanto o tabuleiro já pintava azul e vermelho. Dois pares de cor de
//     jogador rodando ao mesmo tempo é o bug que a §4 do CLAUDE.md descreve
//     para a arte raster, e ele tinha sobrevivido aqui. Hoje o dono sai de
//     `esmalteDe`, como a peça e a carta.
//  2. **A mana era azul** (`bg-blue-400`) — ou seja, a cor do p1. A mana do
//     p2 aparecia na cor do adversário. Hoje é LATÃO, o mesmo hexágono do
//     custo da carta: mana é recurso, não é dono.
//  3. **O relógio era azul quando ativo e vermelho quando curto**, as duas
//     cores de jogador de novo. Hoje o ativo é o texto cheio da moldura, o
//     parado é o fraco, e a urgência é LATÃO mais a BARRA do rodapé, que
//     informa por comprimento — forma, não matiz (§4, "sinal é forma").
// ============================================================
import { RITMO } from '../art/motion';
import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore, MATCH_TIME_MS } from '../store/gameStore';
import { BattleLog } from './BattleLog';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import {
  esmalteDe, pontosHexagono, LATAO, PEDRA, TIPO, ESPACO, corteCss, VEU,
} from '../art/tokens';
import { varTema } from '../art/tema';
import { closeLobby } from '../firebase/firestore';
import { translations } from './translations';

/** mm:ss — abaixo de 10s mostra décimos, que é quando o relógio vira o jogo. */
const formatClock = (ms: number) => {
  const total = Math.max(0, ms);
  if (total < 10_000) return (total / 1000).toFixed(1);
  const s = Math.ceil(total / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const URGENTE_MS = 30_000;

/**
 * Um ponto de mana: o MESMO hexágono de latão do custo da carta.
 *
 * Só existem os pontos que o jogador TEM de teto. A primeira versão desenhava
 * sempre seis, com os ainda bloqueados em cinza de aresta: no turno 1, com
 * teto 1, a fileira virava um ponto aceso e cinco fantasmas que no tabuleiro
 * não se viam — a leitura era "a mana sumiu". O teto se diz pelo número de
 * pontos, que cresce com a partida.
 */
const PontoDeMana: React.FC<{ cheio: boolean }> = ({ cheio }) => (
  <svg width={13} height={13} viewBox="-12 -12 24 24" aria-hidden style={{ display: 'block' }}>
    <polygon
      points={pontosHexagono(10)}
      fill={cheio ? LATAO.base : 'none'}
      stroke={cheio ? LATAO.claro : LATAO.escuro}
      strokeWidth={2.5}
    />
  </svg>
);

/**
 * O bloco de um jogador: medalha de esmalte, nome e a mana em latão.
 *
 * Mora no escopo do módulo de propósito: componente declarado dentro de outro
 * componente é remontado a cada render (e o lint do React Compiler reprova).
 * Por isso recebe por props o que antes lia do closure.
 */
const Jogador: React.FC<{
  id: string;
  nome: string;
  ehVoce: boolean;
  daVez: boolean;
  mana: number;
  maxMana: number;
  rotuloVoce: string;
  aDireita?: boolean;
}> = ({ id, nome, ehVoce, daVez, mana, maxMana, rotuloVoce, aDireita = false }) => {
  const esmalte = esmalteDe(id);
  /*
   * A medalha some no celular. Ela custa 36 px (28 do disco e 8 do vão) em
   * cada lado de uma barra de 374 px, e repete o que o rótulo ao lado já
   * diz: quem é o jogador. De quem é a VEZ continua dito pelo esmalte de
   * fundo do painel, que não ocupa largura nenhuma. Medido: com ela, o
   * painel do p1 passava 21 px da própria coluna e pintava por cima do
   * "T" de "TURN 1".
   */
  const medalha = (
    <div
      className="hidden md:flex"
      style={{
        width: 28, height: 28, borderRadius: '50%',
        background: esmalte.base, border: `2px solid ${esmalte.claro}`,
        alignItems: 'center', justifyContent: 'center',
        color: PEDRA[50], fontSize: 10, fontWeight: TIPO.peso.display,
        flexShrink: 0,
      }}
    >
      {id.toUpperCase()}
    </div>
  );
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: ESPACO.sm,
        minWidth: 0,
        padding: `${ESPACO.xs}px ${ESPACO.md}px`,
        clipPath: corteCss(8),
        // Quem está na vez é marcado por ESMALTE de fundo e opacidade, não
        // por um anel de cor nova.
        background: daVez ? esmalte.escuro : 'transparent',
        opacity: daVez ? 1 : 0.55,
        transition: 'opacity 200ms ease',
      }}
    >
      {!aDireita && medalha}
      <div className="min-w-0" style={{ textAlign: aDireita ? 'right' : 'left' }}>
        <span className="truncate" style={{
          display: 'block', lineHeight: 1,
          fontSize: TIPO.micro, fontWeight: TIPO.peso.negro,
          color: varTema('molduraTexto'),
        }}>
          {nome}
          {ehVoce && (
            <span style={{ marginLeft: ESPACO.xs, fontSize: 9, opacity: 0.6, fontWeight: TIPO.peso.normal }}>
              {rotuloVoce}
            </span>
          )}
        </span>
        {/*
          * A MANA, em duas leituras da MESMA coisa.
          *
          * Os pontos são a leitura boa: conta-se de relance quantos sobraram,
          * sem ler número. Mas eles custam largura — `maxMana` chega a 6, e
          * seis pontos são 88 px em cada lado de uma barra que, num telefone
          * de 390, ainda precisa caber o turno, o relógio e o botão da vez.
          * Com os dois blocos cheios a conta dava 433 px numa barra de 374:
          * o meio era espremido e o nome do turno aparecia cortado ("RN 5").
          *
          * No celular, então, a mesma informação vira número ao lado de UM
          * ponto. Não é emoji nem texto solto: é o mesmo hexágono de latão,
          * o mesmo desenho que a carta usa para o custo (§4).
          */}
        <div
          title={`${mana} / ${maxMana}`}
          aria-label={`${mana} / ${maxMana}`}
          style={{ marginTop: ESPACO.xs }}
        >
          <div
            className="hidden md:flex"
            style={{ gap: 2, justifyContent: aDireita ? 'flex-end' : 'flex-start' }}
          >
            {Array.from({ length: Math.max(maxMana, 1) }).map((_, i) => (
              <PontoDeMana key={i} cheio={i < mana} />
            ))}
          </div>
          <div
            className="flex md:hidden"
            style={{
              gap: ESPACO.xs, alignItems: 'center',
              justifyContent: aDireita ? 'flex-end' : 'flex-start',
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
              fontWeight: TIPO.peso.negro, fontVariantNumeric: 'tabular-nums',
              lineHeight: 1, color: LATAO.claro, whiteSpace: 'nowrap',
            }}
          >
            <PontoDeMana cheio={mana > 0} />
            <span>{mana}/{Math.max(maxMana, 1)}</span>
          </div>
        </div>
      </div>
      {aDireita && medalha}
    </div>
  );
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

  const myRole = useGameStore(state => state.myRole);
  const isPvP = useGameStore(state => state.isPvP);
  const lobbyCode = useGameStore(state => state.lobbyCode);
  const p1Name = useGameStore(state => state.p1Name);
  const p2Name = useGameStore(state => state.p2Name);
  const surrender = useGameStore(state => state.surrender);
  const clearLobbySession = useGameStore(state => state.clearLobbySession);
  const phase = useGameStore(state => state.currentPhase);
  const sandboxMode = useGameStore(state => state.sandboxMode);
  const lobbyId = useGameStore(state => state.lobbyId);

  // No PvP o convidado joga como p2 — fixar 'p1' mostraria o relógio trocado.
  const localPlayerId = isPvP ? (myRole ?? 'p1') : 'p1';
  const foePlayerId = localPlayerId === 'p1' ? 'p2' : 'p1';
  const myTimeMs = players[localPlayerId]?.timeRemainingMs ?? MATCH_TIME_MS;
  const foeTimeMs = players[foePlayerId]?.timeRemainingMs ?? MATCH_TIME_MS;
  const activeTimeMs = currentTurnPlayerId === localPlayerId ? myTimeMs : foeTimeMs;

  const corDoRelogio = (ms: number, ativo: boolean) =>
    ms <= URGENTE_MS ? LATAO.claro
      : ativo ? varTema('molduraTexto')
        : varTema('molduraTextoFraco');

  const isMyTurn = isPvP ? (currentTurnPlayerId === myRole) : (currentTurnPlayerId === 'p1');

  const blocoDe = (id: string) => ({
    id,
    daVez: currentTurnPlayerId === id,
    mana: players[id]?.mana ?? 0,
    maxMana: players[id]?.maxMana ?? 0,
    rotuloVoce: t.you,
  });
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
      }, RITMO.saidaDaSala);
    } else {
      resetGame();
      setCurrentView('MENU');
    }
    setShowConfirm(false);
  };

  return (
    <div
      /*
       * TRÊS COLUNAS, e a do meio é `auto` entre duas `minmax(0, 1fr)`: a
       * grade reparte o que sobra em partes IGUAIS, então o turno e o
       * relógio ficam no centro da tela independentemente do que cada lado
       * carrega. Era uma fila `flex` com o botão de sair na frente, e por
       * isso o meio nascia empurrado — medido a 390×760: centro do bloco em
       * 241 px numa tela cujo centro é 195, e o bloco do p2 vazando 7 px
       * para fora da direita. Ver a armadilha do alinhamento no CLAUDE.md §4.
       */
      className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 md:gap-4 w-full px-2 md:px-4 py-1 md:py-2 z-20 shrink-0 relative"
      style={{
        background: varTema('moldura'),
        borderBottom: `1px solid ${varTema('molduraAresta')}`,
      }}
    >
      {showConfirm && createPortal(
        <div
          className="fixed inset-0 z-[999] flex items-center justify-center p-4"
          style={{ background: VEU.base }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="max-w-xs w-full"
          >
            <Painel perna={14} elevacao="alta">
              <div style={{ padding: ESPACO.xl, textAlign: 'center' }}>
                <Titulo como="h3" tamanho={TIPO.titulo}>{t.leaveBattlefield}</Titulo>
                <p style={{
                  margin: `${ESPACO.md}px 0 ${ESPACO.xl}px`,
                  fontSize: TIPO.micro, lineHeight: 1.5,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {isPvP ? t.quitConfirmPvP : t.quitConfirmPvE}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.sm }}>
                  <Botao tom="latao" tamanho="grande" esticar onClick={handleQuit}>
                    {t.confirmExit}
                  </Botao>
                  <Botao tom="fantasma" esticar onClick={() => setShowConfirm(false)}>
                    {t.backToGame}
                  </Botao>
                </div>
              </div>
            </Painel>
          </motion.div>
        </div>,
        document.body,
      )}

      {/* ESQUERDA: sair e o jogador local. */}
      <div className="flex items-center gap-1 md:gap-4 min-w-0">
        <Botao
          tom="fantasma"
          tamanho="pequeno"
          onClick={() => {
            if (phase === 'GAME_OVER') handleQuit();
            else setShowConfirm(true);
          }}
          title={isPvP ? t.forfeit : t.quit}
          aria-label={isPvP ? t.forfeit : t.quit}
          style={{ display: 'flex', alignItems: 'center', gap: ESPACO.xs, flexShrink: 0 }}
        >
          {/*
           * Só a seta, também no celular. A palavra custava 38 px numa linha
           * que já não cabia — com ela, o bloco do p2 vazava 7 px para fora
           * da tela a 390 px. O rótulo continua existindo para quem lê a
           * tela (`title` e `aria-label`), e a saída pede confirmação, então
           * o ícone sozinho não arrisca nada.
           */}
          <svg width={14} height={14} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Botao>

        {!sandboxMode
          ? <Jogador {...blocoDe('p1')} nome={isPvP ? p1Name : 'P1'} ehVoce={isPvP && myRole === 'p1'} />
          : <div className="hidden md:block w-48" />}
      </div>

      {/* MEIO: turno, relógio e a ação principal. */}
      <div className="flex flex-col items-center gap-1">
          <div style={{ display: 'flex', alignItems: 'center', gap: ESPACO.sm, whiteSpace: 'nowrap' }}>
            <Rotulo tamanho={10}>
              {sandboxMode ? t.simulator : `${t.turn} ${turnNumber}`}
            </Rotulo>
            {isPvP && lobbyCode && (
              <Rotulo tamanho={9} style={{ color: LATAO.claro }}>{lobbyCode}</Rotulo>
            )}
            {!sandboxMode && isTimerRunning && (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: ESPACO.xs,
                fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                fontWeight: TIPO.peso.negro, fontVariantNumeric: 'tabular-nums',
              }}>
                <span style={{ color: corDoRelogio(myTimeMs, currentTurnPlayerId === localPlayerId) }}>
                  {formatClock(myTimeMs)}
                </span>
                <span style={{ color: varTema('molduraAresta') }}>/</span>
                <span style={{ color: corDoRelogio(foeTimeMs, currentTurnPlayerId !== localPlayerId) }}>
                  {formatClock(foeTimeMs)}
                </span>
              </span>
            )}
          </div>

          {isAiThinking && (
            <Rotulo tamanho={10} style={{ color: LATAO.claro }}>{t.aiThinking}</Rotulo>
          )}
          {isAwaitingDiscard && (
            <Rotulo tamanho={10} style={{ color: LATAO.claro }}>
              {isMyTurn ? t.discardBadge : t.waitingDiscard}
            </Rotulo>
          )}
          {isMyTurn && !sandboxMode && !isAiThinking && !isAwaitingDiscard && (
            <Botao tom="latao" tamanho="pequeno" onClick={triggerEndTurn}>{t.pass}</Botao>
          )}
        </div>

      {/* DIREITA: o adversário, encostado na borda. */}
      <div className="flex items-center justify-end min-w-0">
        {!sandboxMode ? (
          <Jogador {...blocoDe('p2')} nome={isPvP ? p2Name : 'P2'} ehVoce={isPvP && myRole === 'p2'} aDireita />
        ) : (
          <Jogador {...blocoDe('p1')} nome="P1" ehVoce={false} aDireita />
        )}
      </div>

      {/* Narração no celular: botão e gaveta. */}
      <div className="sm:hidden absolute top-full right-2 mt-2 flex flex-col items-end gap-2 z-30">
        <button
          onClick={toggleLog}
          aria-label={t.battleLog}
          style={{
            padding: ESPACO.md,
            clipPath: corteCss(8),
            border: 'none',
            background: isLogVisible ? LATAO.base : varTema('molduraAlta'),
            color: isLogVisible ? PEDRA[900] : varTema('molduraTextoFraco'),
            cursor: 'pointer',
          }}
        >
          <svg width={18} height={18} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>

        <AnimatePresence>
          {isLogVisible && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="w-[85vw] max-w-xs origin-top-right pointer-events-auto"
            >
              <BattleLog />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* O PAVIO: o relógio dito por COMPRIMENTO, que é o que sobrevive ao
          daltonismo e à visão periférica de quem está olhando o tabuleiro. */}
      {!sandboxMode && isTimerRunning && (
        <div
          className="absolute bottom-0 left-0 right-0 overflow-hidden"
          style={{ height: 2, background: varTema('molduraAresta') }}
        >
          <div
            style={{
              height: '100%',
              background: activeTimeMs <= URGENTE_MS ? LATAO.claro : LATAO.escuro,
              width: `${Math.max(0, Math.min(1, activeTimeMs / MATCH_TIME_MS)) * 100}%`,
              transition: 'width 500ms linear',
            }}
          />
        </div>
      )}
    </div>
  );
};
