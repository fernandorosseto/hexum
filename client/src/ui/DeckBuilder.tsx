// ============================================================
//  ui/DeckBuilder.tsx
//  Tela de construção de baralho.
//
//  O motor já aceitava uma receita por jogador desde que o baralho virou
//  parâmetro; esta tela é o que transforma as 21 cartas existentes em DECISÃO,
//  que é o maior ganho de profundidade disponível sem desenhar carta nova.
//
//  Regra de ouro §3.1: as regras (12 + 4 + 4, máximo de 2 cópias) moram em
//  `shared/deckRecipe.ts`. Aqui só se desenha o veredito que `deckProblems`
//  devolve — nenhum número de regra está escrito neste arquivo.
// ============================================================
import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  HERO_POOL, ARTIFACTS, SPELLS, ARTIFACT_NAMES, SPELL_NAMES,
  ARTIFACT_DESCRIPTIONS, SPELL_DESCRIPTIONS, UNIT_STATS, UNIT_DESCRIPTIONS,
  DEFAULT_RECIPE, DECK_RULES, deckProblems, recipeFromChoice, expectedCardCost,
  getClassDisplayName, type DeckProblem
} from 'shared';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';

/** Heróis montáveis. O Rei entra em campo por `addInitialUnit`, não pelo baralho. */
const HEROIS_MONTAVEIS = HERO_POOL.filter(h => h.unitId !== 'unit_rei');

function preencher(texto: string, vars: Record<string, string | number>): string {
  return texto.replace(/\{(\w+)\}/g, (_, chave) => String(vars[chave] ?? `{${chave}}`));
}

// ── Peça de carta ────────────────────────────────────────────
interface PecaProps {
  titulo: string;
  subtitulo: string;
  custo: number;
  copias: number;
  onClick: () => void;
  descricao?: string;
}

const Peca: React.FC<PecaProps> = ({ titulo, subtitulo, custo, copias, onClick, descricao }) => (
  <button
    onClick={onClick}
    title={descricao}
    aria-pressed={copias > 0}
    className={`relative text-left rounded-xl border p-3 transition-all active:scale-[0.97] ${
      copias > 0
        ? 'bg-indigo-900/50 border-indigo-400/60 shadow-[0_0_18px_rgba(99,102,241,0.2)]'
        : 'bg-black/40 border-white/10 hover:border-white/30 hover:bg-black/60'
    }`}
  >
    <div className="flex items-start justify-between gap-2">
      <p className={`font-black text-sm leading-tight ${copias > 0 ? 'text-white' : 'text-white/70'}`}>
        {titulo}
      </p>
      <span className="shrink-0 w-6 h-6 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[11px] font-black flex items-center justify-center">
        {custo}
      </span>
    </div>
    <p className="text-[11px] text-white/40 mt-1 line-clamp-2 leading-snug">{subtitulo}</p>
    {copias > 0 && (
      <span className="absolute -top-2 -left-2 min-w-6 h-6 px-1.5 rounded-full bg-indigo-500 text-white text-[11px] font-black flex items-center justify-center shadow-lg">
        ×{copias}
      </span>
    )}
  </button>
);

// ── Seção ────────────────────────────────────────────────────
// Fora do componente de propósito: definida dentro, ela seria um componente
// NOVO a cada render, e o React remontaria a grade inteira a cada clique.
const Secao: React.FC<{
  titulo: string; de: number; ate: number; children: React.ReactNode;
}> = ({ titulo, de, ate, children }) => (
  <section className="mb-7">
    <div className="flex items-baseline gap-3 mb-3">
      <h2 className="text-white font-black text-sm tracking-[0.25em] uppercase">{titulo}</h2>
      <span className={`text-xs font-bold ${de === ate ? 'text-emerald-400' : 'text-amber-400'}`}>
        {de} / {ate}
      </span>
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">{children}</div>
  </section>
);

// ── Tela ─────────────────────────────────────────────────────
export const DeckBuilder: React.FC = () => {
  const language = useGameStore(s => s.language);
  const deck = useGameStore(s => s.deck);
  const setDeck = useGameStore(s => s.setDeck);
  const setCurrentView = useGameStore(s => s.setCurrentView);
  const t = translations[language];

  const [herois, setHerois] = useState<string[]>(() => [...deck.heroes]);
  const [artefatos, setArtefatos] = useState<string[]>(() => deck.artifactPool.slice(0, deck.artifactCount));
  const [feiticos, setFeiticos] = useState<string[]>(() => deck.spellPool.slice(0, deck.spellCount));

  const receita = useMemo(
    () => recipeFromChoice({ heroes: herois, artifacts: artefatos, spells: feiticos }),
    [herois, artefatos, feiticos]
  );
  const problemas = useMemo(() => deckProblems(receita), [receita]);
  const pronto = problemas.length === 0;
  const total = herois.length + artefatos.length + feiticos.length;

  // Clique cicla: 0 → 1 → … → máximo → 0. Uma carta a mais é um clique, e
  // tirar não exige procurar outro controle.
  const alternarHeroi = (id: string) => setHerois(atual => {
    const copias = atual.filter(h => h === id).length;
    if (copias >= DECK_RULES.maxCopiesPerHero) return atual.filter(h => h !== id);
    return [...atual, id];
  });
  const alternarUnico = (
    id: string, lista: string[], set: (v: string[]) => void
  ) => set(lista.includes(id) ? lista.filter(x => x !== id) : [...lista, id]);

  const padrao = () => {
    setHerois([...DEFAULT_RECIPE.heroes]);
    setArtefatos(DEFAULT_RECIPE.artifactPool.slice(0, DEFAULT_RECIPE.artifactCount));
    setFeiticos(DEFAULT_RECIPE.spellPool.slice(0, DEFAULT_RECIPE.spellCount));
  };

  const salvar = () => {
    if (!pronto) return;
    setDeck(receita);
    setCurrentView('MENU');
  };

  const textoDoProblema = (p: DeckProblem): string => {
    if (p.code === 'too_many_copies') {
      const heroi = HERO_POOL.find(h => h.id === p.id);
      return preencher(t.deckTooManyCopies, { max: p.max, name: heroi?.name[language] ?? p.id });
    }
    const molde = p.code === 'hero_count' ? t.deckNeedMoreHeroes
      : p.code === 'artifact_count' ? t.deckNeedMoreArtifacts
        : t.deckNeedMoreSpells;
    return preencher(molde, { have: p.have, need: p.need });
  };

  return (
    <div className="fixed inset-0 z-[200] bg-[#0a0d12] overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 py-8 pb-36">
        <button
          onClick={() => setCurrentView('MENU')}
          className="text-white/50 hover:text-white text-sm font-bold mb-5 transition-colors"
        >
          ‹ {t.backToMenu}
        </button>

        <h1 className="text-white font-black text-2xl tracking-tight">{t.deckBuilder}</h1>
        <p className="text-white/40 text-sm mt-1">{t.deckBuilderSub}</p>
        <p className="text-white/30 text-xs mt-1">{t.deckClickHint}</p>

        <div className="mt-7">
          <Secao titulo={t.deckHeroes} de={herois.length} ate={DECK_RULES.heroSlots}>
            {HEROIS_MONTAVEIS.map(h => {
              const stats = UNIT_STATS[h.unitId];
              return (
                <Peca
                  key={h.id}
                  titulo={h.name[language]}
                  subtitulo={`${getClassDisplayName(stats.class, language)} · ${stats.attack}/${stats.hp}`}
                  custo={stats.mana}
                  copias={herois.filter(x => x === h.id).length}
                  onClick={() => alternarHeroi(h.id)}
                  descricao={UNIT_DESCRIPTIONS[h.unitId]?.[language]}
                />
              );
            })}
          </Secao>

          <Secao titulo={t.deckArtifacts} de={artefatos.length} ate={DECK_RULES.artifactSlots}>
            {ARTIFACTS.map(a => (
              <Peca
                key={a.id}
                titulo={ARTIFACT_NAMES[a.id]?.[language] ?? a.name}
                subtitulo={ARTIFACT_DESCRIPTIONS[a.id]?.[language] ?? ''}
                custo={a.manaCost}
                copias={artefatos.includes(a.id) ? 1 : 0}
                onClick={() => alternarUnico(a.id, artefatos, setArtefatos)}
                descricao={ARTIFACT_DESCRIPTIONS[a.id]?.[language]}
              />
            ))}
          </Secao>

          <Secao titulo={t.deckSpells} de={feiticos.length} ate={DECK_RULES.spellSlots}>
            {SPELLS.map(sp => (
              <Peca
                key={sp.id}
                titulo={SPELL_NAMES[sp.id]?.[language] ?? sp.name}
                subtitulo={SPELL_DESCRIPTIONS[sp.id]?.[language] ?? ''}
                custo={sp.manaCost}
                copias={feiticos.includes(sp.id) ? 1 : 0}
                onClick={() => alternarUnico(sp.id, feiticos, setFeiticos)}
                descricao={SPELL_DESCRIPTIONS[sp.id]?.[language]}
              />
            ))}
          </Secao>
        </div>
      </div>

      {/* Barra fixa: o veredito fica sempre visível, sem rolar de volta. */}
      <motion.div
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        className="fixed bottom-0 inset-x-0 bg-[#0a0d12]/95 backdrop-blur-xl border-t border-white/10 px-4 py-3"
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex-1 min-w-[12rem]">
            {pronto ? (
              <p className="text-emerald-400 font-bold text-sm">
                {preencher(t.deckReady, { n: total })}
                <span className="text-white/35 font-medium ml-2">
                  {t.deckAvgMana} {expectedCardCost(receita).toFixed(1)}
                </span>
              </p>
            ) : (
              <ul className="text-amber-400/90 text-xs font-semibold leading-relaxed">
                {problemas.map((p, i) => <li key={i}>{textoDoProblema(p)}</li>)}
              </ul>
            )}
          </div>

          <button
            onClick={padrao}
            className="px-4 py-2.5 rounded-xl border border-white/15 text-white/60 hover:text-white hover:border-white/35 text-xs font-black uppercase tracking-widest transition-all"
          >
            {t.deckDefault}
          </button>
          <button
            onClick={salvar}
            disabled={!pronto}
            className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              pronto
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-[0_0_24px_rgba(99,102,241,0.35)] active:scale-[0.97]'
                : 'bg-white/5 text-white/25 cursor-not-allowed'
            }`}
          >
            {t.deckSaveAndBack}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
