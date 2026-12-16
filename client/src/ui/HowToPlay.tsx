import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { marcarTutorialVisto } from '../store/firstRun';

/**
 * COMO JOGAR — seis telas, abertas sozinhas na primeira visita.
 *
 * Onde colocar isto era a pergunta. Fica nos DOIS lugares, e a diferença está
 * no tom:
 *
 * - Na primeira visita abre sozinho, porque quem chega não sabe o que um
 *   Lanceiro faz, e o jogo não tem nada que conte. O botão de pular é o
 *   primeiro da fileira, com o mesmo peso dos outros: tutorial obrigatório que
 *   não se fecha é o jeito mais rápido de perder o jogador que já conhece o
 *   gênero.
 * - No menu fica para sempre, porque quem volta depois de um mês precisa
 *   reler, e porque a regra do relógio e a do limite de mão são as duas que o
 *   jogador descobre tarde e da pior forma.
 *
 * É um "como jogar", não um tutorial guiado passo a passo no tabuleiro. Dito
 * com todas as letras para não se confundirem: um guiado precisa de roteiro,
 * estado de partida fabricado e bloqueio de clique fora do passo — outra
 * ordem de trabalho, e que só vale depois de a campanha existir.
 */

const TOTAL = 6;

/**
 * O painel em si. Só existe enquanto está aberto, e é por isso que `passo`
 * pode ser um `useState(0)` simples: reabrir REMONTA, então quem voltou para
 * reler começa do início sem nenhum efeito de reset.
 */
const Painel: React.FC<{ fechar: () => void }> = ({ fechar }) => {
  const language = useGameStore(s => s.language);
  const t = translations[language];
  const [passo, setPasso] = useState(0);

  const telas = [
    { icone: '👑', titulo: t.tut1Title, texto: t.tut1Body },
    { icone: '💎', titulo: t.tut2Title, texto: t.tut2Body },
    { icone: '⚔️', titulo: t.tut3Title, texto: t.tut3Body },
    { icone: '📜', titulo: t.tut4Title, texto: t.tut4Body },
    { icone: '⏱️', titulo: t.tut5Title, texto: t.tut5Body },
    { icone: '⌨️', titulo: t.tut6Title, texto: t.tut6Body },
  ];

  const encerrar = useCallback(() => { marcarTutorialVisto(); fechar(); }, [fechar]);
  const ultimo = passo === TOTAL - 1;

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); encerrar(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); setPasso(p => Math.min(p + 1, TOTAL - 1)); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); setPasso(p => Math.max(p - 1, 0)); }
    };
    // Captura: enquanto o tutorial está aberto, as setas são dele, não do
    // cursor do tabuleiro.
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [encerrar]);

  const tela = telas[passo];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.howToPlay}
        >
          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            className="w-full max-w-lg bg-[#111318] border border-white/10 rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            <div className="px-6 pt-6 pb-2 flex items-center justify-between">
              <h2 className="text-white/90 font-black text-xs tracking-[0.3em] uppercase">{t.howToPlay}</h2>
              <span className="text-slate-600 text-[11px] font-mono">
                {t.tutorialStep.replace('{n}', String(passo + 1)).replace('{total}', String(TOTAL))}
              </span>
            </div>

            <div className="px-6 py-5 min-h-[14rem]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={passo}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="text-4xl mb-3">{tela.icone}</div>
                  <h3 className="text-white font-black text-lg leading-tight mb-2">{tela.titulo}</h3>
                  <p className="text-slate-400 text-sm leading-relaxed">{tela.texto}</p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Marcadores de passo */}
            <div className="px-6 flex gap-1.5">
              {telas.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setPasso(i)}
                  aria-label={t.tutorialStep.replace('{n}', String(i + 1)).replace('{total}', String(TOTAL))}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    i === passo ? 'bg-amber-400' : i < passo ? 'bg-amber-400/30' : 'bg-white/10'
                  }`}
                />
              ))}
            </div>

            <div className="px-6 py-5 flex items-center gap-2">
              <button
                onClick={encerrar}
                className="px-3 py-2 text-slate-500 hover:text-slate-300 text-xs font-bold tracking-wide transition-colors"
              >
                {t.tutorialSkip}
              </button>
              <div className="flex-1" />
              <button
                onClick={() => setPasso(p => Math.max(p - 1, 0))}
                disabled={passo === 0}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 border border-white/10 hover:bg-white/5 disabled:opacity-25 disabled:hover:bg-transparent transition-all"
              >
                {t.tutorialBack}
              </button>
              <button
                onClick={() => (ultimo ? encerrar() : setPasso(p => p + 1))}
                className="px-5 py-2 rounded-xl text-xs font-black text-amber-100 bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 transition-all"
              >
                {ultimo ? t.tutorialStart : t.tutorialNext}
              </button>
            </div>
          </motion.div>
    </motion.div>
  );
};

export const HowToPlay: React.FC = () => {
  const aberto = useGameStore(s => s.showHowToPlay);
  const fechar = useGameStore(s => s.closeHowToPlay);
  return <AnimatePresence>{aberto && <Painel fechar={fechar} />}</AnimatePresence>;
};
