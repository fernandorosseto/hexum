import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { Painel } from './Painel';
import { Rotulo } from './Tipografia';
import { corteCss, LATAO, TIPO, ESPACO, VEU } from '../art/tokens';
import { varTema } from '../art/tema';

/**
 * Lista de atalhos, aberta por `?` (ou `H`) e pelo botão do HUD.
 *
 * Existe porque atalho que ninguém descobre não serve: o jogo não tem tutorial
 * nem manual, então a própria tela precisa contar.
 *
 * A 7.6 só trocou a casca (`bg-[#111318]`, `rounded-2xl`, `text-amber-200/90`)
 * pelo `Painel` e pelos tokens. A tecla continua em MONOESPAÇADA de propósito:
 * ali o que se lê é o rótulo da tecla do teclado, não texto do jogo.
 */
export const ShortcutHelp: React.FC = () => {
  const aberto = useGameStore(s => s.showShortcutHelp);
  const fechar = useGameStore(s => s.toggleShortcutHelp);
  const language = useGameStore(s => s.language);
  const t = translations[language];

  // Esc fecha. O painel diz "Esc — limpa a seleção" e, enquanto ele estava
  // aberto, Esc fazia exatamente isso e MAIS NADA: o diálogo ficava de pé por
  // cima do tabuleiro. Captura, como no tutorial: enquanto há diálogo aberto,
  // a tecla é dele.
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
    };
    window.addEventListener('keydown', aoTeclar, true);
    return () => window.removeEventListener('keydown', aoTeclar, true);
  }, [aberto, fechar]);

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
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ background: VEU.base }}
          onClick={fechar}
        >
          <motion.div
            initial={{ scale: 0.95, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 10 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md"
          >
            <Painel perna={14} elevacao="alta">
              <div
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: `${ESPACO.md}px ${ESPACO.lg}px`,
                  borderBottom: `1px solid ${varTema('molduraAresta')}`,
                }}
              >
                <Rotulo tamanho={TIPO.micro} style={{ color: varTema('molduraTexto') }}>
                  {t.shortcuts}
                </Rotulo>
                <button
                  onClick={fechar}
                  aria-label={t.close}
                  style={{
                    border: 'none', background: 'transparent', cursor: 'pointer',
                    color: varTema('molduraTextoFraco'),
                    fontSize: 18, lineHeight: 1, padding: `0 ${ESPACO.xs}px`,
                  }}
                >
                  ×
                </button>
              </div>
              <ul style={{ margin: 0, padding: ESPACO.sm, listStyle: 'none' }}>
                {linhas.map(linha => (
                  <li
                    key={linha.teclas}
                    style={{
                      display: 'flex', alignItems: 'center', gap: ESPACO.md,
                      padding: `${ESPACO.sm}px ${ESPACO.xs}px`,
                    }}
                  >
                    <kbd
                      style={{
                        minWidth: '8.5rem', textAlign: 'center',
                        padding: `${ESPACO.xs}px ${ESPACO.sm}px`,
                        clipPath: corteCss(5),
                        background: varTema('molduraAlta'),
                        color: LATAO.claro,
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                        fontSize: TIPO.micro - 1,
                        fontWeight: TIPO.peso.negro,
                      }}
                    >
                      {linha.teclas}
                    </kbd>
                    <span style={{
                      fontFamily: TIPO.familia.texto,
                      fontSize: TIPO.micro,
                      color: varTema('molduraTextoFraco'),
                    }}>
                      {linha.texto}
                    </span>
                  </li>
                ))}
              </ul>
            </Painel>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
