// ============================================================
//  ui/SandboxUI.tsx
//  A janela de ferramentas do Simulador.
//
//  O que a 7.6 corrigiu: o dono da peça era `bg-blue-600`/`bg-red-600` escrito
//  à mão — por acaso a mesma família do esmalte novo, mas de outra fonte, que
//  é a forma do bug da §4. Pior, os selos de "conjurar" e "equipar" usavam
//  ROXO e VERMELHO para dizer TIPO DE CARTA, enquanto o vermelho é o esmalte
//  do p2 e a carta diz o tipo pelo CORTE desde a 7.5. Hoje o dono sai de
//  `esmalteDe`, a ferramenta é latão e a casca é `Painel`.
// ============================================================
import React, { useState } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { UNIT_STATS, ARTIFACTS, SPELLS, ARTIFACT_NAMES, SPELL_NAMES } from 'shared';
import { translations } from './translations';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Abas } from './Abas';
import { Rotulo } from './Tipografia';
import { IconeBaralho } from '../art/Icone';
import { esmalteDe, corteCss, LATAO, TIPO, ESPACO } from '../art/tokens';
import { varTema } from '../art/tema';

type AbaDoArsenal = 'unidades' | 'cartas';

/** Botão de item do arsenal: unidade para invocar, carta para aplicar. */
const ItemDoArsenal: React.FC<{
  rotulo: string;
  selo?: string;
  esmalte: string;
  disabled?: boolean;
  onClick: () => void;
}> = ({ rotulo, selo, esmalte, disabled, onClick }) => (
  <button
    disabled={disabled}
    onClick={onClick}
    style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: ESPACO.sm, width: '100%',
      padding: `${ESPACO.sm}px ${ESPACO.md}px`,
      clipPath: corteCss(6),
      border: 'none', textAlign: 'left',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.3 : 1,
      background: varTema('molduraAlta'),
      color: varTema('molduraTexto'),
      fontFamily: TIPO.familia.texto, fontSize: TIPO.micro - 1,
      fontWeight: TIPO.peso.forte,
    }}
  >
    <span>{rotulo}</span>
    {selo && (
      // O selo leva o esmalte de QUEM VAI RECEBER a carta: é o único dado de
      // dono nesta janela, e por isso é o único lugar com esmalte.
      <span style={{
        flexShrink: 0,
        padding: '1px 4px',
        background: esmalte,
        color: varTema('molduraTexto'),
        fontSize: 8, fontWeight: TIPO.peso.display,
        textTransform: 'uppercase', letterSpacing: '0.04em',
      }}>
        {selo}
      </span>
    )}
  </button>
);

const ArsenalBoxP1: React.FC = () => {
  const { spawnUnit, addCardToHand, sandboxPlayCard, purifyArena, selectedHex, triggerEndTurn, toggleAutoPlay, isAutoPlay } = useGameStore();
  const [activeTab, setActiveTab] = useState<AbaDoArsenal>('unidades');
  const [selectedPlayer, setSelectedPlayer] = useState<'p1' | 'p2'>('p1');
  const [size, setSize] = useState({ width: 260, height: 420 });
  const dragControls = useDragControls();
  const language = useGameStore(state => state.language);
  const t = translations[language];

  const unitNames = Object.keys(UNIT_STATS);
  const esmalte = esmalteDe(selectedPlayer);

  const paraAMao = (cardId: string) => (
    <button
      onClick={() => addCardToHand(cardId)}
      title={t.toHand}
      aria-label={t.toHand}
      style={{
        flexShrink: 0,
        padding: `0 ${ESPACO.sm}px`,
        clipPath: corteCss(5),
        border: 'none', cursor: 'pointer',
        background: varTema('molduraAlta'),
        color: varTema('molduraTextoFraco'),
      }}
    >
      <IconeBaralho size={14} />
    </button>
  );

  return (
    <motion.div
      drag dragControls={dragControls} dragListener={false} dragMomentum={false}
      initial={{ x: 16, y: 90 }}
      style={{ width: size.width, height: size.height }}
      className="fixed z-[100] cursor-default select-none"
    >
      <Painel perna={12} elevacao="alta" alturaCheia className="flex flex-col overflow-hidden">
        {/* Cabeçalho: arrastar daqui. */}
        <div
          onPointerDown={(e) => dragControls.start(e)}
          className="flex items-center justify-between shrink-0 cursor-move active:cursor-grabbing"
          style={{
            padding: ESPACO.md,
            borderBottom: `1px solid ${varTema('molduraAresta')}`,
          }}
        >
          <div className="flex items-center" style={{ gap: ESPACO.sm }}>
            <span style={{ width: 6, height: 6, background: esmalte.claro, flexShrink: 0 }} />
            <Rotulo tamanho={10} style={{ color: varTema('molduraTexto') }}>{t.warSimulator}</Rotulo>
          </div>
          <div className="flex" style={{ gap: 2 }}>
            {(['p1', 'p2'] as const).map(id => {
              const ativo = selectedPlayer === id;
              return (
                <button
                  key={id}
                  onClick={() => setSelectedPlayer(id)}
                  style={{
                    padding: `2px ${ESPACO.sm}px`,
                    clipPath: corteCss(4),
                    border: 'none', cursor: 'pointer',
                    background: ativo ? esmalteDe(id).base : 'transparent',
                    color: ativo ? varTema('molduraTexto') : varTema('molduraTextoFraco'),
                    fontFamily: TIPO.familia.texto, fontSize: 9,
                    fontWeight: TIPO.peso.display, textTransform: 'uppercase',
                  }}
                >
                  {id.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>

        <Abas
          nome={t.warSimulator}
          valor={activeTab}
          aoTrocar={setActiveTab}
          style={{ margin: ESPACO.sm, flexShrink: 0 }}
          opcoes={[
            { id: 'unidades', rotulo: t.units },
            { id: 'cartas', rotulo: t.cards },
          ]}
        />

        <div
          className="flex-1 overflow-y-auto custom-scrollbar"
          style={{ padding: `0 ${ESPACO.sm}px ${ESPACO.sm}px` }}
        >
          {activeTab === 'unidades' ? (
            <div className="grid grid-cols-2" style={{ gap: ESPACO.xs }}>
              {unitNames.map(name => (
                <ItemDoArsenal
                  key={name}
                  rotulo={UNIT_STATS[name]?.name[language] || name}
                  esmalte={esmalte.base}
                  disabled={!selectedHex}
                  onClick={() => selectedHex && spawnUnit(name, selectedHex, selectedPlayer)}
                />
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: ESPACO.xs }}>
              {SPELLS.map(spell => (
                <div key={spell.id} className="flex" style={{ gap: 2 }}>
                  <ItemDoArsenal
                    rotulo={SPELL_NAMES[spell.id]?.[language] || spell.name}
                    selo={t.cast}
                    esmalte={esmalte.base}
                    disabled={!selectedHex}
                    onClick={() => selectedHex && sandboxPlayCard(spell.id, selectedHex, selectedPlayer)}
                  />
                  {paraAMao(spell.id)}
                </div>
              ))}
              {ARTIFACTS.map(art => (
                <div key={art.id} className="flex" style={{ gap: 2 }}>
                  <ItemDoArsenal
                    rotulo={ARTIFACT_NAMES[art.id]?.[language] || art.name}
                    selo={t.equip}
                    esmalte={esmalte.base}
                    disabled={!selectedHex}
                    onClick={() => selectedHex && sandboxPlayCard(art.id, selectedHex, selectedPlayer)}
                  />
                  {paraAMao(art.id)}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rodapé */}
        <div
          className="shrink-0 relative flex"
          style={{
            gap: ESPACO.sm, padding: ESPACO.md,
            borderTop: `1px solid ${varTema('molduraAresta')}`,
          }}
        >
          <Botao tom="neutro" tamanho="pequeno" onClick={triggerEndTurn} style={{ flex: 1 }}>
            {t.endTurn}
          </Botao>
          <Botao tom="neutro" tamanho="pequeno" onClick={purifyArena} style={{ flex: 0.6 }}>
            {t.purify}
          </Botao>
          {import.meta.env.DEV && (
            <Botao
              tom={isAutoPlay ? 'latao' : 'neutro'}
              tamanho="pequeno"
              onClick={toggleAutoPlay}
              style={{ flex: 0.8 }}
            >
              {isAutoPlay ? t.stopSimulation : t.simulate}
            </Botao>
          )}
          {/* Alça de redimensionar */}
          <motion.div
            drag
            dragMomentum={false}
            dragConstraints={{ left: 0, top: 0 }}
            onDrag={(_e, info) => {
              setSize(prev => ({
                width: Math.max(180, prev.width + info.delta.x),
                height: Math.max(200, prev.height + info.delta.y),
              }));
            }}
            onDragEnd={(e) => { if (e.target instanceof HTMLElement) e.target.style.transform = 'none'; }}
            className="absolute bottom-1 right-1 w-3 h-3 cursor-nwse-resize flex items-center justify-center"
          >
            <div style={{ width: 4, height: 4, background: LATAO.escuro }} />
          </motion.div>
        </div>
      </Painel>
    </motion.div>
  );
};

export const SandboxUI: React.FC = () => {
  const sandboxMode = useGameStore(state => state.sandboxMode);
  if (!sandboxMode) return null;
  return <ArsenalBoxP1 />;
};
