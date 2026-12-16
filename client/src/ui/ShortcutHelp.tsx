import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';

/**
 * Lista de atalhos, aberta por `?` (ou `H`) e pelo botão do HUD.
 *
 * Existe porque atalho que ninguém descobre não serve: o jogo não tem tutorial
 * nem manual, então a própria tela precisa contar.
 */
export const ShortcutHelp: React.FC = () => {
  const aberto = useGameStore(s => s.showShortcutHelp);
  const fechar = useGameStore(s => s.toggleShortcutHelp);
  const language = useGameStore(s => s.language);
  const t = translations[language];

  const linhas: { teclas: string; texto: string }[] = [
    { teclas: '← ↑ → ↓ / W A S D', texto: t.keyMoveCursor },
    { teclas: 'Enter / Space', texto: t.keyActivate },
    { teclas: 'Tab', texto: t.keyNextUnit },
    { teclas: 'Shift + Tab', texto: t.keyPrevUnit },
    { teclas: '1 – 9', texto: t.keyPickCard },
    { teclas: 'Esc', texto: t.keyCancel },
    { teclas: 'P', texto: t.keyEndTurn },
    { teclas: 'I', texto: t.keyInspect },
    { teclas: '? / H', texto: t.keyHelp },
  ];

  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4"
          onClick={fechar}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md bg-[#111318] border border-white/10 rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.7)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <h2 className="text-white font-black text-sm tracking-[0.2em] uppercase">{t.shortcuts}</h2>
              <button
                onClick={fechar}
                className="text-slate-500 hover:text-white transition-colors text-lg leading-none px-2"
                aria-label={t.close}
              >
                ×
              </button>
            </div>
            <ul className="p-3">
              {linhas.map(linha => (
                <li key={linha.teclas} className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-white/5">
                  <kbd className="min-w-[8.5rem] text-[11px] font-mono font-bold text-amber-200/90 bg-black/40 border border-white/10 rounded-md px-2 py-1 text-center">
                    {linha.teclas}
                  </kbd>
                  <span className="text-slate-400 text-xs">{linha.texto}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
