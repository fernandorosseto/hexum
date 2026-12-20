import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { ANIMACOES_LIGADAS, DURACAO, SUAVIZACAO, tempo } from '../art/motion';
import { ESMALTE, PEDRA } from '../art/tokens';

/**
 * BRILHO DE BORDA: clarão elétrico suave no perímetro da tela quando a Cadeia
 * de Relâmpagos cai no tabuleiro.
 *
 * - Centro 100% transparente (nunca cobre as peças nem ofusca a leitura);
 * - Pico sincronizado aos 35% de `DURACAO.feitico`, junto com o contato do
 *   raio, `Lampejo`, `Baque`, recuo e `-N`, seguido de uma segunda piscada
 *   curta acompanhando o estalo do relâmpago;
 * - Desliga sozinho sob `prefers-reduced-motion` ou `ANIMACOES_LIGADAS = false`;
 * - `pointer-events-none` para nunca engolir clique (`CLAUDE.md` §4).
 */
export const BrilhoDeBorda: React.FC = () => {
  const efeito = useGameStore(s => s.efeitoAtivo);
  const reduzido = useReducedMotion();

  if (!ANIMACOES_LIGADAS || reduzido) return null;

  const ativo = efeito?.desenho.tipo === 'conjuracao' && efeito.desenho.variante === 'raio';
  const chave = ativo
    ? `borda-raio-${efeito.alvos.map(a => `${a.q},${a.r}`).join('|')}`
    : null;
  const duracaoMs = efeito?.duracaoMs ?? DURACAO.feitico;

  return (
    <AnimatePresence>
      {ativo && chave && (
        <motion.div
          key={chave}
          aria-hidden="true"
          data-efeito="brilho-de-borda"
          data-variante="raio"
          className="fixed inset-0 pointer-events-none z-40"
          style={{
            backgroundImage: [
              `linear-gradient(to bottom, ${PEDRA[50]} 0%, ${ESMALTE.p1.claro} 12px, transparent 64px)`,
              `linear-gradient(to top, ${PEDRA[50]} 0%, ${ESMALTE.p1.claro} 12px, transparent 64px)`,
              `linear-gradient(to right, ${PEDRA[50]} 0%, ${ESMALTE.p1.claro} 12px, transparent 64px)`,
              `linear-gradient(to left, ${PEDRA[50]} 0%, ${ESMALTE.p1.claro} 12px, transparent 64px)`,
            ].join(', '),
            boxShadow: `inset 0 0 28px 2px ${ESMALTE.p1.claro}`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 0.42, 0.14, 0.28, 0] }}
          exit={{ opacity: 0, transition: { duration: 0 } }}
          transition={{
            duration: tempo(duracaoMs),
            ease: SUAVIZACAO.golpe,
            times: [0, 0.3, 0.36, 0.5, 0.64, 1],
          }}
        />
      )}
    </AnimatePresence>
  );
};
