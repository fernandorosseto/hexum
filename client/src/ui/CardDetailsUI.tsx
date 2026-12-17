// ============================================================
//  ui/CardDetailsUI.tsx
//  A carta em tamanho grande: o que está selecionado, na mão ou no tabuleiro.
//
//  Era a segunda das três leituras de id de carta, e a única que conhecia a
//  REGRA — por isso tinha o seu próprio objeto, os seus oito temas de cor por
//  classe (`UNIT_ART_COLORS`) e os seus ícones de letra ("f" de feitiço, "a"
//  de artefato). Hoje é a mesma `Carta` da mão e do construtor, em `grande`,
//  e o que sobra aqui é o que SÓ esta tela tem: estados ativos, artefatos
//  equipados e o botão de habilidade.
// ============================================================
import React from 'react';
import { useGameStore } from '../store/gameStore';
import { getFearStatus, buffLabels, ARTIFACT_NAMES } from 'shared';
import { motion } from 'framer-motion';
import { BuffGlyph } from '../art/BuffGlyph';
import { CardGlyph } from '../art/CardGlyph';
import { Carta } from './Carta';
import { dadosDaCarta, dadosDaUnidade, type DadosDaCarta } from './cartaDados';
import { PEDRA, TIPO, ESPACO, corteCss } from '../art/tokens';
import { varTema } from '../art/tema';
import { translations } from './translations';

/**
 * Celular ou desktop, ouvindo o `resize`.
 *
 * Era `window.innerWidth < 768` lido direto no corpo do componente: o valor
 * congelava no primeiro render e só se corrigia quando o store mudava por
 * outro motivo. Girar o aparelho deixava o painel no modo errado.
 */
function useEstreito(): boolean {
  const [estreito, setEstreito] = React.useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768,
  );
  React.useEffect(() => {
    const medir = () => setEstreito(window.innerWidth < 768);
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  return estreito;
}

/** O rótulo do estado sem o emoji: quem desenha o estado é o `BuffGlyph`. */
function semEmoji(texto: string): string {
  return texto.replace(/^[^\p{L}]+/u, '');
}

export const CardDetailsUI: React.FC = () => {
  const selectedCardId = useGameStore(state => state.selectedCard);
  const selectedHex = useGameStore(state => state.selectedHex);
  const boardUnits = useGameStore(state => state.boardUnits);
  const selectedAbility = useGameStore(state => state.selectedAbility);
  const setSelectedAbility = useGameStore(state => state.setSelectedAbility);
  const currentPlayerId = useGameStore(state => state.currentTurnPlayerId);
  const sandboxMode = useGameStore(state => state.sandboxMode);
  const activePlayer = useGameStore(state => state.players[currentPlayerId]);
  const setSelectedHex = useGameStore(state => state.setSelectedHex);
  const setSelectedCard = useGameStore(state => state.setSelectedCard);
  const isInspectMode = useGameStore(state => state.isInspectMode);
  const isCardDetailsVisible = useGameStore(state => state.isCardDetailsVisible);
  const gameState = useGameStore(state => state);
  const language = useGameStore(state => state.language);
  const t = translations[language];

  // ── O que está selecionado ───────────────────────────────
  let dados: DadosDaCarta | null = null;
  let dono = 'p1';
  let ataque: number | undefined;
  let vida: number | undefined;
  let buffs: Array<{ type: string; duration: number }> | undefined;
  let artefatos: string[] | undefined;

  const unidadeNoHex = selectedHex
    ? Object.values(boardUnits).find(u => u.position.q === selectedHex.q && u.position.r === selectedHex.r)
    : undefined;

  if (selectedCardId) {
    dados = dadosDaCarta(selectedCardId, language);
    dono = currentPlayerId;
  } else if (unidadeNoHex) {
    // A peça em campo mostra os valores ATUAIS, não os de base.
    dados = dadosDaUnidade(unidadeNoHex.cardId, language);
    if (dados) {
      dono = unidadeNoHex.playerId;
      ataque = unidadeNoHex.playerId === 'p2' && sandboxMode ? 0 : unidadeNoHex.attack;
      vida = unidadeNoHex.hp;
      buffs = unidadeNoHex.buffs;
      artefatos = unidadeNoHex.equippedArtifacts;
    }
  }

  const estreito = useEstreito();

  if (!dados) {
    if (!isInspectMode || !estreito) return null;
    // Modo inspeção no celular, sem nada escolhido ainda.
    return (
      <motion.div
        initial={{ x: '-100%', opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '-100%', opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="flex flex-col z-40 fixed left-0 top-1/2 -translate-y-1/2 w-[65%] max-w-[240px]"
      >
        <div
          className="p-6 text-center"
          style={{ clipPath: corteCss(12), background: varTema('faceAlta'), color: varTema('texto') }}
        >
          <h2 style={{
            margin: 0, fontSize: TIPO.corpo, fontWeight: TIPO.peso.display,
            textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
          }}>
            {t.inspectMode}
          </h2>
          <p style={{ margin: `${ESPACO.sm}px 0 0`, fontSize: TIPO.micro, color: varTema('textoFraco') }}>
            {t.inspectDetails}
          </p>
        </div>
      </motion.div>
    );
  }

  const temHabilidade =
    !selectedCardId && selectedHex &&
    (dados.classe === 'Cavaleiro' || dados.classe === 'Assassino') &&
    (sandboxMode || dono === currentPlayerId);
  const semMana = !sandboxMode && activePlayer.mana < 3;
  const medo = unidadeNoHex ? getFearStatus(unidadeNoHex, gameState) : null;

  return (
    <motion.div
      initial={{ x: '-100%', opacity: 0 }}
      animate={{
        x: estreito ? (isCardDetailsVisible ? 0 : '-100%') : 0,
        opacity: estreito && !isCardDetailsVisible ? 0 : 1,
      }}
      exit={{ x: '-100%', opacity: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      // O `position` sai de UM lado só. Era `relative ... ${estreito ? 'fixed
      // left-0 top-1/2 -translate-y-1/2' : ''}`, com as duas classes na mesma
      // lista: no celular quem vencia era o `relative`, então `top-1/2` e
      // `-translate-y-1/2` passavam a contar a partir da posição ESTÁTICA, no
      // alto do invólucro, e o painel nascia metade fora da tela, por cima do
      // HUD. Medido: caixa em y = -132 de 263 de altura.
      // `w-fit` no desktop: sem isso o invólucro ocupa a coluna inteira e o
      // botão de fechar, que é ancorado nele, flutua longe da carta.
      className={`z-40 flex flex-col ${estreito
        ? 'fixed left-0 top-1/2 -translate-y-1/2 w-[65%] max-w-[240px]'
        : 'relative w-fit'}`}
    >
      <Carta
        dados={dados}
        rotulos={t}
        tamanho="grande"
        dono={dono}
        // No celular a carta ocupa a gaveta inteira; no desktop ela tem a
        // largura do tamanho `grande`, senão estica com a coluna e a janela
        // vira um painel de 600px com um glifo pequeno no meio.
        esticar={estreito}
        ataque={ataque}
        vida={vida}
      >
        {/* ── estados ativos, só para peça em campo ───────── */}
        {unidadeNoHex && (buffs?.length || medo?.inRange) && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: ESPACO.xs,
            padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px`,
          }}>
            {buffs?.map((buff, i) => {
              const info = buffLabels[buff.type];
              if (!info) return null;
              return (
                <span key={i} style={{
                  display: 'inline-flex', alignItems: 'center', gap: ESPACO.xs,
                  padding: `2px ${ESPACO.xs}px`,
                  clipPath: corteCss(4),
                  background: varTema('aresta'), color: varTema('texto'),
                  fontSize: 10, fontWeight: TIPO.peso.negro,
                }}>
                  <BuffGlyph buff={buff.type} size={12} />
                  {semEmoji(info.label[language])} ({buff.duration}t)
                </span>
              );
            })}
            {medo?.inRange && (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: ESPACO.xs,
                padding: `2px ${ESPACO.xs}px`,
                clipPath: corteCss(4),
                background: varTema('aresta'), color: varTema('texto'),
                fontSize: 10, fontWeight: TIPO.peso.negro,
              }}>
                <BuffGlyph buff="fear" size={12} />
                {t.fear} ({(medo.chance * 100).toFixed(0)}%)
              </span>
            )}
          </div>
        )}

        {/* ── artefatos equipados ─────────────────────────── */}
        {artefatos && artefatos.length > 0 && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: ESPACO.xs,
            padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px`,
          }}>
            {artefatos.map((artId, i) => (
              <span key={i} style={{
                display: 'inline-flex', alignItems: 'center', gap: ESPACO.xs,
                padding: `2px ${ESPACO.xs}px`,
                clipPath: corteCss(4),
                background: varTema('aresta'), color: varTema('texto'),
                fontSize: 10, fontWeight: TIPO.peso.negro,
              }}>
                <CardGlyph cardId={artId} size={12} />
                {ARTIFACT_NAMES[artId]?.[language] || artId}
              </span>
            ))}
          </div>
        )}

        {/* ── habilidade especial ─────────────────────────── */}
        {temHabilidade && (
          <div style={{ padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px` }}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                const nome = dados.classe === 'Cavaleiro' ? 'choque' : 'salto';
                setSelectedAbility(selectedAbility === nome ? null : nome);
              }}
              style={{
                width: '100%',
                clipPath: corteCss(8),
                border: 'none',
                padding: `${ESPACO.sm}px`,
                background: selectedAbility ? varTema('destaque') : varTema('aresta'),
                color: selectedAbility ? PEDRA[900] : varTema('texto'),
                fontSize: TIPO.micro, fontWeight: TIPO.peso.display,
                textTransform: 'uppercase', letterSpacing: TIPO.rastreio.largo,
                cursor: semMana ? 'not-allowed' : 'pointer',
                opacity: semMana ? 0.4 : 1,
              }}
            >
              {selectedAbility ? t.stop : (dados.classe === 'Cavaleiro' ? t.surge : t.move)}
            </button>
          </div>
        )}
      </Carta>

      {/* Fechar: fora da carta, para não disputar a grade com o custo. */}
      <button
        onClick={() => { setSelectedHex(null); setSelectedCard(null); }}
        aria-label="fechar"
        style={{
          // FORA da carta: por dentro ele caía em cima do nome, que é
          // alinhado à direita na grade da §6.
          position: 'absolute', top: -10, right: -10, zIndex: 1,
          width: 24, height: 24,
          clipPath: corteCss(6),
          border: 'none', background: varTema('aresta'), color: varTema('texto'),
          fontSize: TIPO.micro, fontWeight: TIPO.peso.display, cursor: 'pointer',
          lineHeight: 1,
        }}
      >
        ✕
      </button>
    </motion.div>
  );
};
