import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { marcarTutorialVisto } from '../store/firstRun';
import { Painel } from './Painel';
import { Botao } from './Botao';
import { Rotulo } from './Tipografia';
import { UnitGlyph } from '../art/UnitGlyph';
import { MarcaAtaque } from '../art/Marca';
import {
  IconeMana, IconePergaminho, IconeRelogio, IconeTeclado,
} from '../art/Icone';
import { LATAO, TIPO, ESPACO, VEU } from '../art/tokens';
import { varTema } from '../art/tema';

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
const PainelDoTutorial: React.FC<{ fechar: () => void }> = ({ fechar }) => {
  const language = useGameStore(s => s.language);
  const t = translations[language];
  const [passo, setPasso] = useState(0);

  // Os seis ícones eram emoji (👑 💎 ⚔️ 📜 ⏱️ ⌨️). Aqui eles explicam a
  // REGRA, então viraram o mesmo desenho que o jogo usa para dizê-la: o rei é
  // o glifo do rei, o ataque é a marca de ataque. Quem leu o tutorial
  // reconhece a forma no tabuleiro.
  const telas = [
    { icone: <UnitGlyph unitClass="Rei" size={44} />, titulo: t.tut1Title, texto: t.tut1Body },
    { icone: <IconeMana size={44} />, titulo: t.tut2Title, texto: t.tut2Body },
    { icone: <MarcaAtaque size={44} />, titulo: t.tut3Title, texto: t.tut3Body },
    { icone: <IconePergaminho size={44} />, titulo: t.tut4Title, texto: t.tut4Body },
    { icone: <IconeRelogio size={44} />, titulo: t.tut5Title, texto: t.tut5Body },
    { icone: <IconeTeclado size={44} />, titulo: t.tut6Title, texto: t.tut6Body },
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
      className="fixed inset-0 z-[70] backdrop-blur-sm flex items-center justify-center p-4"
      style={{ background: VEU.forte }}
      role="dialog"
      aria-modal="true"
      aria-label={t.howToPlay}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, y: 12 }}
        className="w-full max-w-lg"
      >
        <Painel perna={16} elevacao="alta">
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: `${ESPACO.xl}px ${ESPACO.xl}px ${ESPACO.sm}px`,
          }}>
            <Rotulo tamanho={TIPO.micro} style={{ color: varTema('molduraTexto') }}>
              {t.howToPlay}
            </Rotulo>
            <span style={{
              fontFamily: TIPO.familia.texto, fontSize: TIPO.micro - 1,
              fontVariantNumeric: 'tabular-nums',
              color: varTema('molduraTextoFraco'),
            }}>
              {t.tutorialStep.replace('{n}', String(passo + 1)).replace('{total}', String(TOTAL))}
            </span>
          </div>

          <div style={{ padding: `${ESPACO.lg}px ${ESPACO.xl}px`, minHeight: '14rem' }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={passo}
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.18 }}
              >
                <div style={{ color: LATAO.claro, marginBottom: ESPACO.md }}>{tela.icone}</div>
                <h3 style={{
                  margin: `0 0 ${ESPACO.sm}px`,
                  fontFamily: TIPO.familia.display, fontSize: TIPO.titulo,
                  fontWeight: TIPO.peso.negro, letterSpacing: '0.04em',
                  textTransform: 'uppercase', lineHeight: 1.15,
                  color: varTema('molduraTexto'),
                }}>
                  {tela.titulo}
                </h3>
                <p style={{
                  margin: 0, fontFamily: TIPO.familia.texto,
                  fontSize: TIPO.corpo, lineHeight: 1.6,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {tela.texto}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Marcadores de passo: a barra cheia é o passo atual, a meia é o
              que já passou. Comprimento e preenchimento, não matiz. */}
          <div style={{ display: 'flex', gap: ESPACO.xs, padding: `0 ${ESPACO.xl}px` }}>
            {telas.map((_, i) => (
              <button
                key={i}
                onClick={() => setPasso(i)}
                aria-label={t.tutorialStep.replace('{n}', String(i + 1)).replace('{total}', String(TOTAL))}
                style={{
                  height: 3, flex: 1, border: 'none', padding: 0, cursor: 'pointer',
                  background: i <= passo ? LATAO.base : varTema('molduraAresta'),
                  opacity: i === passo ? 1 : i < passo ? 0.45 : 1,
                  transition: 'opacity 150ms ease',
                }}
              />
            ))}
          </div>

          <div style={{
            display: 'flex', alignItems: 'center', gap: ESPACO.sm,
            padding: `${ESPACO.lg}px ${ESPACO.xl}px ${ESPACO.xl}px`,
          }}>
            <Botao tom="fantasma" tamanho="pequeno" onClick={encerrar}>
              {t.tutorialSkip}
            </Botao>
            <div className="flex-1" />
            <Botao
              tom="neutro"
              tamanho="pequeno"
              onClick={() => setPasso(p => Math.max(p - 1, 0))}
              disabled={passo === 0}
            >
              {t.tutorialBack}
            </Botao>
            <Botao
              tom="latao"
              tamanho="pequeno"
              onClick={() => (ultimo ? encerrar() : setPasso(p => p + 1))}
            >
              {ultimo ? t.tutorialStart : t.tutorialNext}
            </Botao>
          </div>
        </Painel>
      </motion.div>
    </motion.div>
  );
};

export const HowToPlay: React.FC = () => {
  const aberto = useGameStore(s => s.showHowToPlay);
  const fechar = useGameStore(s => s.closeHowToPlay);
  return <AnimatePresence>{aberto && <PainelDoTutorial fechar={fechar} />}</AnimatePresence>;
};
