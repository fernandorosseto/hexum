import React from 'react';
import { useGameStore } from '../store/gameStore';
import { getPendingDiscards } from 'shared';
import { Carta } from './Carta';
import { dadosDaCarta } from './cartaDados';
import { LATAO, PEDRA, TIPO, ESPACO, ELEVACAO, corteCss } from '../art/tokens';
import { varTema } from '../art/tema';
import { translations } from './translations';

/**
 * A MÃO.
 *
 * Eram fichas REDONDAS de 68/96px com o nome escrito por cima do glifo, e as
 * cores vinham de um par de jogador que não existe mais (`#0b622f` verde e
 * `#602471` roxo, enquanto o tabuleiro já pintava azul e vermelho). Hoje são
 * CARTAS — o mesmo componente da tela de detalhe e do construtor de baralho —
 * e quem lê um id de carta é `cartaDados.ts`, uma vez só.
 */
export const HandUI: React.FC = () => {
  const currentTurnPlayerId = useGameStore(state => state.currentTurnPlayerId);
  const players = useGameStore(state => state.players);
  const myRole = useGameStore(state => state.myRole);
  const isPvP = useGameStore(state => state.isPvP);
  const language = useGameStore(state => state.language);
  const t = translations[language];

  // Em PvP mostramos sempre a mão do MEU papel; no solo, a do p1.
  const targetPlayerId = isPvP ? (myRole || 'p1') : 'p1';
  const player = players[targetPlayerId];
  const hand = player?.hand || [];

  const selectedCard = useGameStore(state => state.selectedCard);
  const setSelectedCard = useGameStore(state => state.setSelectedCard);
  const setSelectedHex = useGameStore(state => state.setSelectedHex);
  const offerCard = useGameStore(state => state.offerCard);
  const discardCard = useGameStore(state => state.discardCard);
  const isAiThinking = useGameStore(state => state.isAiThinking);

  const isMyTurn = currentTurnPlayerId === targetPlayerId;

  // Limite de mão: o turno fica parado até o excedente ser descartado.
  const pendingDiscards = useGameStore(state => getPendingDiscards(state, targetPlayerId));
  const isDiscarding = pendingDiscards > 0;

  return (
    <div className="relative flex flex-col items-center gap-3 max-md:w-full max-md:min-w-0">

      {isDiscarding && (
        <div
          className="px-4 py-2 text-center"
          style={{
            clipPath: corteCss(10),
            background: LATAO.base,
            color: PEDRA[900],
            boxShadow: ELEVACAO.media,
          }}
        >
          <p style={{
            margin: 0, fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
            textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo, lineHeight: 1.2,
          }}>
            {t.discardTitle}
          </p>
          <p style={{ margin: `${ESPACO.xs}px 0 0`, fontSize: TIPO.micro, fontWeight: TIPO.peso.forte, lineHeight: 1.2 }}>
            {t.discardPrompt.replace('{n}', String(pendingDiscards))}
          </p>
        </div>
      )}

      {!isDiscarding && selectedCard && player?.canOfferCard && isMyTurn && (
        <button
          onClick={() => {
            offerCard(selectedCard);
            setSelectedCard(null);
          }}
          style={{
            clipPath: corteCss(8),
            background: LATAO.base,
            color: PEDRA[900],
            padding: `${ESPACO.xs}px ${ESPACO.lg}px`,
            fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
            textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
            border: 'none', cursor: 'pointer', boxShadow: ELEVACAO.media,
          }}
        >
          {t.sacrificeForMana}
        </button>
      )}

      {/* A MÃO É UM LEQUE quando não cabe — como mão de carta de verdade.
          Rolar resolvia o transbordo, mas escondia: com quatro cartas a
          quarta ficava fora da tela a 390 px, e carta que não se vê não se
          considera. Aqui cada carta mora numa CAIXA que encolhe (`min-w`
          libera o piso de `min-width:auto`, que é o que travava o encolher) e
          a carta, de largura fixa, passa por cima da vizinha. Quem decide é o
          flex: com três cartas nada encolhe e o leque nem aparece; com cinco,
          cada uma mostra ~64 px, bem acima dos 44 px de alvo de toque. A
          ÚLTIMA não encolhe, para a da ponta aparecer inteira.

          A faixa continua rolando como rede, e isso precisa SE VER: o
          esmaecido nas pontas é `.mao-rolante`, no `index.css`, e só no
          celular — no desktop a faixa não rola e a máscara comeria a borda da
          primeira e da última carta. É máscara (alfa), então não nomeia cor
          nenhuma. */}
      <div
        className="mao-rolante max-md:w-full max-md:min-w-0 flex flex-row gap-1 md:gap-2 overflow-x-auto md:overflow-visible snap-x snap-mandatory md:snap-none scrollbar-hide px-3 md:px-0 pt-3"
        style={{
          WebkitOverflowScrolling: 'touch',
          opacity: isMyTurn ? 1 : 0.45,
          pointerEvents: isMyTurn ? undefined : 'none',
          transition: 'opacity 200ms ease',
        }}
      >
        {hand.map((cardId, idx) => {
          const dados = dadosDaCarta(cardId, language);
          if (!dados) return null;
          const selecionada = selectedCard === dados.id;
          const ultima = idx === hand.length - 1;
          return (
            <div
              key={`${cardId}-${idx}`}
              className={`snap-center relative ${ultima ? 'shrink-0' : 'min-w-[2.75rem]'}`}
              // A de cima é a da DIREITA, como numa mão aberta na mesa — e a
              // escolhida passa à frente de todas, para o realce não ficar
              // escondido embaixo da vizinha.
              style={{ zIndex: selecionada ? hand.length + 1 : idx }}
            >
              <Carta
                dados={dados}
                rotulos={t}
                tamanho="pequena"
                dono={targetPlayerId}
                selecionada={selecionada}
                indisponivel={!isMyTurn || player.mana < dados.custo}
                onClick={() => {
                  if (!isMyTurn) return;
                  if (isDiscarding) { discardCard(dados.id); return; }
                  setSelectedCard(selecionada ? null : dados.id);
                  setSelectedHex(null);
                }}
              />
            </div>
          );
        })}
      </div>

      {!isMyTurn && (
        <div style={{
          fontSize: TIPO.micro, fontWeight: TIPO.peso.negro,
          textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
          color: varTema('textoFraco'),
        }}>
          {isAiThinking ? t.opponentThinking : t.waitingTurn}
        </div>
      )}
    </div>
  );
};
