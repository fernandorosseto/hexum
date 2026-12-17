// ============================================================
//  ui/BattleLog.tsx
//  A narração da partida.
//
//  O que a 7.6 corrigiu: as entradas vinham de `bg-blue-950` / `bg-red-950`
//  com borda `border-l-blue-500` — por acaso a MESMA família do esmalte novo,
//  mas escrita à mão em Tailwind. Duas fontes para a cor do dono é a forma
//  exata do bug da §4 ("o dono da peça é esmalte, e sai de `esmalteDe`"):
//  basta o esmalte do p2 virar âmbar um dia para o log continuar vermelho.
//  Hoje a cor do dono sai de `esmalteDe(playerId)` e o canto é o corte de 30°,
//  não `rounded-lg`.
// ============================================================
import React, { useEffect, useRef } from 'react';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { motion } from 'framer-motion';
import { esmalteDe, PEDRA, TIPO, ESPACO, corteCss } from '../art/tokens';
import { varTema } from '../art/tema';

/** A idade da entrada vira opacidade: o mais novo é o que se lê. */
const opacidadePorIdade = (idade: number) =>
  idade === 0 ? 1 : idade < 3 ? 0.75 : idade < 8 ? 0.45 : 0.25;

export const BattleLog: React.FC = () => {
  const logs = useGameStore(state => state.logs);
  const t = translations[useGameStore(state => state.language) ?? 'en'];
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll para o fundo quando novos logs chegam
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div
      ref={scrollRef}
      className="flex flex-col max-h-[160px] md:max-h-[300px] overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{
        gap: ESPACO.xs,
        padding: ESPACO.sm,
        clipPath: corteCss(10),
        background: varTema('moldura'),
        fontFamily: TIPO.familia.texto,
      }}
    >
      {logs.map((log, index) => {
        // Entrada sem dono (regra do motor, fim de turno) fica na pedra da
        // moldura: não inventa um terceiro esmalte.
        const esmalte = log.playerId === 'p1' || log.playerId === 'p2'
          ? esmalteDe(log.playerId)
          : null;
        return (
          <motion.div
            key={log.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: opacidadePorIdade(logs.length - 1 - index), x: 0 }}
            className="shrink-0"
            style={{
              padding: `${ESPACO.xs}px ${ESPACO.sm}px`,
              clipPath: corteCss(6),
              background: esmalte ? esmalte.escuro : varTema('molduraAlta'),
              borderLeft: `3px solid ${esmalte ? esmalte.claro : varTema('molduraAresta')}`,
              color: esmalte ? PEDRA[50] : varTema('molduraTexto'),
            }}
          >
            <p style={{
              margin: 0,
              fontSize: TIPO.micro - 1,
              fontWeight: TIPO.peso.forte,
              lineHeight: 1.3,
            }}>
              {log.message}
              {/* A repetição se diz por CONTADOR, não por cópia: seis recusas
                  iguais empurravam o resto do log para fora da tela. */}
              {log.vezes > 1 && (
                <span style={{ opacity: 0.7, fontWeight: TIPO.peso.normal }}>
                  {` \u00d7${log.vezes}`}
                </span>
              )}
            </p>
          </motion.div>
        );
      })}

      {logs.length === 0 && (
        <div style={{
          padding: `${ESPACO.sm}px ${ESPACO.md}px`,
          clipPath: corteCss(6),
          background: varTema('molduraAlta'),
          color: varTema('molduraTextoFraco'),
          fontSize: TIPO.micro - 1,
          fontStyle: 'italic',
        }}>
          {t.waitingMoves}
        </div>
      )}
    </div>
  );
};
