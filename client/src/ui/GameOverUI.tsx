// ============================================================
//  ui/GameOverUI.tsx
//  O desfecho.
//
//  O que a 7.6 corrigiu aqui, e é a mesma dívida de sempre:
//
//  1. **Vitória era VERDE-ESMERALDA e derrota ROXA** (`emerald-400`,
//     `purple-500`, mais um `#b794f4` cravado). Ou seja: um TERCEIRO par de
//     cor de jogador, e o roxo era justamente o roxo antigo do p2 — o par que
//     a 7.2 tirou do tabuleiro. Hoje a vitória sai no ESMALTE DE QUEM VENCEU
//     (o seu, se foi você) e a derrota na pedra da moldura.
//  2. **👑 e 💀 eram o sinal do resultado** — emoji, ou seja, fonte de
//     terceiro, para o dado mais importante da partida (§4, "emoji é fonte de
//     terceiro"). Hoje é o glifo do REI, que é literalmente do que trata a
//     regra: o aro inteiro quando o seu rei ficou de pé, o aro ROMPIDO e o
//     glifo tombado quando ele caiu. Sobrevive a `grayscale(1)`.
//  3. O resto (`rounded-xl`, `bg-white text-black`, `#0a0f1a`) virou `Painel`,
//     `Botao` e `Titulo`.
// ============================================================
import { RITMO } from '../art/motion';
import React, { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { UnitGlyph } from '../art/UnitGlyph';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import { esmalteDe, LATAO, PEDRA, TIPO, ESPACO, VEU } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * O selo do desfecho: o rei na medalha.
 *
 * A diferença entre ganhar e perder é de FORMA, não de matiz — o aro fecha ou
 * se rompe, e o glifo fica de pé ou tomba. A cor é só o reforço.
 */
const SeloDeResultado: React.FC<{ venceu: boolean; esmalte: string; aro: string }> = ({
  venceu, esmalte, aro,
}) => (
  <div style={{ position: 'relative', width: 128, height: 128 }}>
    <svg viewBox="-64 -64 128 128" width={128} height={128} aria-hidden
      style={{ position: 'absolute', inset: 0 }}>
      <circle r={52} fill={esmalte} stroke="none" />
      <circle
        r={52}
        fill="none"
        stroke={aro}
        strokeWidth={4}
        // O aro rompido: dois arcos e dois vãos. Em `grayscale(1)` continua
        // sendo a única diferença que o olho precisa.
        strokeDasharray={venceu ? undefined : '96 36'}
        strokeDashoffset={venceu ? undefined : 18}
      />
    </svg>
    <div
      style={{
        position: 'absolute', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: aro,
        transform: venceu ? undefined : 'rotate(24deg) translateY(4px)',
      }}
    >
      <UnitGlyph unitClass="Rei" size={56} />
    </div>
  </div>
);

export const GameOverUI: React.FC = () => {
  const winner = useGameStore(s => s.winner);
  const winReason = useGameStore(s => s.winReason);
  const isPvP = useGameStore(s => s.isPvP);
  const myRole = useGameStore(s => s.myRole);
  const setCurrentView = useGameStore(s => s.setCurrentView);
  const resetGame = useGameStore(s => s.resetGame);
  const clearLobbySession = useGameStore(s => s.clearLobbySession);
  const language = useGameStore(s => s.language);
  const t = translations[language];

  const [shouldShow, setShouldShow] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  // Delay inicial de 2 segundos antes de subir o modal
  useEffect(() => {
    if (!winner) return;
    const delayTimer = setTimeout(() => setShouldShow(true), RITMO.telaDeFim);
    return () => clearTimeout(delayTimer);
  }, [winner]);

  // Timer automático de 1 minuto para sair da partida
  useEffect(() => {
    if (!winner || !shouldShow) return;

    const autoExitTimer = setTimeout(() => {
      if (useGameStore.getState().isPvP) clearLobbySession();
      resetGame();
      setCurrentView('MENU');
    }, RITMO.saidaAutomatica);

    return () => clearTimeout(autoExitTimer);
  }, [winner, shouldShow, resetGame, setCurrentView, clearLobbySession]);

  if (!winner || !shouldShow) return null;

  // No PvP o convidado joga como p2; fixar 'p1' mostrava derrota para quem venceu.
  const localPlayerId = isPvP ? (myRole ?? 'p1') : 'p1';
  const isVictory = winner === localPlayerId;

  // Vitória: o esmalte de quem venceu (o seu). Derrota: a pedra da moldura —
  // sem esmalte nenhum, porque não há dono a celebrar.
  const esmalteDoSelo = isVictory ? esmalteDe(localPlayerId).escuro : varTema('molduraAlta');
  const corDoAro = isVictory ? LATAO.claro : varTema('molduraTextoFraco');

  // Sem isso a tela só diz "Vitória"/"Derrota" e o jogador não entende por quê
  // — especialmente na derrota por baralho vazio, que não tem nada no tabuleiro.
  const subtitle =
    winReason === 'deckout'   ? (isVictory ? t.enemyDeckedOut : t.youDeckedOut)
    : winReason === 'timeout'   ? (isVictory ? t.enemyRanOutOfTime : t.youRanOutOfTime)
    : winReason === 'surrender' ? (isVictory ? t.enemySurrendered : t.youSurrendered)
    : winReason === 'abandon'   ? (isVictory ? t.enemyAbandoned : t.youAbandoned)
    : (isVictory ? t.enemyKingDefeated : t.kingFell);

  // Versão minimizada do modal para revisão do campo
  if (isMinimized) {
    return (
      <div className="fixed top-20 right-4 z-[600] animate-in slide-in-from-right duration-500">
        <Botao
          tom={isVictory ? 'latao' : 'neutro'}
          tamanho="grande"
          onClick={() => setIsMinimized(false)}
          style={{ display: 'flex', alignItems: 'center', gap: ESPACO.sm }}
        >
          <span style={{ display: 'flex', color: 'currentColor' }}>
            <UnitGlyph
              unitClass="Rei"
              size={16}
              style={{ transform: isVictory ? undefined : 'rotate(24deg)' }}
            />
          </span>
          {t.viewResult}
        </Botao>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center backdrop-blur-md animate-in fade-in duration-700"
      style={{ background: VEU.base }}
    >
      <div
        className="flex flex-col items-center max-w-sm w-full px-10 text-center"
        style={{ gap: ESPACO.xxl }}
      >
        <div className="animate-in zoom-in duration-1000 slide-in-from-bottom-12">
          <SeloDeResultado venceu={isVictory} esmalte={esmalteDoSelo} aro={corDoAro} />
        </div>

        <div
          className="animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300 fill-mode-both"
          style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.md }}
        >
          <Titulo
            tamanho={48}
            style={{ color: isVictory ? LATAO.claro : varTema('molduraTexto') }}
          >
            {isVictory ? t.victory : t.defeat}
          </Titulo>
          <Rotulo tamanho={9}>{subtitle}</Rotulo>
        </div>

        <div
          className="w-full animate-in fade-in slide-in-from-bottom-4 duration-700 delay-500 fill-mode-both"
          style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.sm }}
        >
          <Botao
            tom="latao"
            tamanho="grande"
            esticar
            onClick={() => {
              if (isPvP) clearLobbySession();
              resetGame();
            }}
          >
            {t.newBattle}
          </Botao>

          <Botao tom="fantasma" tamanho="pequeno" esticar onClick={() => setIsMinimized(true)}>
            {t.reviewBoard}
          </Botao>

          <Botao
            tom="neutro"
            tamanho="grande"
            esticar
            onClick={() => {
              if (isPvP) clearLobbySession();
              resetGame();
              setCurrentView('MENU');
            }}
          >
            {t.backToMenu}
          </Botao>
        </div>

        <p style={{
          margin: 0,
          fontFamily: TIPO.familia.texto,
          fontSize: 10,
          fontWeight: TIPO.peso.forte,
          textTransform: 'uppercase',
          letterSpacing: TIPO.rastreio.largo,
          color: PEDRA[400],
        }}>
          {t.autoReturn}
        </p>
      </div>
    </div>
  );
};
