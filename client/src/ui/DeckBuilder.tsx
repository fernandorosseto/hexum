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
  HERO_POOL, ARTIFACTS, SPELLS,
  DEFAULT_RECIPE, DECK_RULES, deckProblems, recipeFromChoice, expectedCardCost,
  type DeckProblem
} from 'shared';
import { useGameStore } from '../store/gameStore';
import { translations } from './translations';
import { Carta } from './Carta';
import { larguraDaCarta } from './cartaMedidas';
import { dadosDaCarta } from './cartaDados';
import { Botao } from './Botao';
import { Titulo, Rotulo } from './Tipografia';
import { IconeVoltar, IconeAlerta } from '../art/Icone';
import { LATAO, TIPO, ESPACO } from '../art/tokens';
import { varTema } from '../art/tema';

/** Heróis montáveis. O Rei entra em campo por `addInitialUnit`, não pelo baralho. */
const HEROIS_MONTAVEIS = HERO_POOL.filter(h => h.unitId !== 'unit_rei');

function preencher(texto: string, vars: Record<string, string | number>): string {
  return texto.replace(/\{(\w+)\}/g, (_, chave) => String(vars[chave] ?? `{${chave}}`));
}

// A "peça de carta" local morreu na 7.5: era a TERCEIRA leitura de id de
// carta do cliente, e a que indexava `UNIT_DESCRIPTIONS` por `unitId` quando
// o mapa é por classe — a descrição do herói vinha vazia desde que esta tela
// existe. Hoje a grade desenha a MESMA `Carta` da mão e do painel de detalhe.

// ── Seção ────────────────────────────────────────────────────
// Fora do componente de propósito: definida dentro, ela seria um componente
// NOVO a cada render, e o React remontaria a grade inteira a cada clique.
const Secao: React.FC<{
  titulo: string; de: number; ate: number; children: React.ReactNode;
}> = ({ titulo, de, ate, children }) => (
  <section style={{ marginBottom: ESPACO.xxl }}>
    <div className="flex items-baseline" style={{ gap: ESPACO.md, marginBottom: ESPACO.md }}>
      <Rotulo tamanho={TIPO.micro} style={{ color: varTema('molduraTexto') }}>{titulo}</Rotulo>
      {/* Cheio contra incompleto se diz por LATÃO contra pedra, não por verde
          contra âmbar: as duas cores do Tailwind que estavam aqui não são cor
          de nada no jogo. */}
      <span style={{
        fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
        fontWeight: TIPO.peso.negro,
        fontVariantNumeric: 'tabular-nums',
        color: de === ate ? LATAO.claro : varTema('molduraTextoFraco'),
      }}>
        {de} / {ate}
      </span>
    </div>
    {/*
      A COLUNA SE MEDE PELA CARTA, não a carta pela coluna.

      Era `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4` com a carta `esticar`:
      num monitor de 1280 a coluna dava 242px e a carta obedecia, enquanto a
      altura continuava vindo do conteúdo (201px). Resultado medido: 242×201,
      razão 0,83 — uma carta DEITADA, e ninguém tinha escolhido isso. No
      celular a mesma carta dava 175×201 (1,15). A mesma carta, quatro
      proporções na mesma build (ver `PROPORCAO_DA_CARTA` em `art/tokens.ts`).

      Com `auto-fill` e um trilho que começa na largura de DESENHO, o número
      de colunas é o que couber e a carta fica do tamanho que foi desenhada em
      qualquer tela. O `1fr` no topo da faixa só reparte a sobra do fim da
      linha; a carta não estica dentro dela, porque não recebe mais `esticar`.
    */}
    <div
      className="grid"
      style={{
        gap: ESPACO.sm,
        gridTemplateColumns: `repeat(auto-fill, minmax(${larguraDaCarta('media')}px, 1fr))`,
        justifyItems: 'center',
      }}
    >
      {children}
    </div>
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
    <div
      className="fixed inset-0 z-[200] overflow-y-auto"
      style={{ background: varTema('moldura') }}
    >
      <div className="max-w-5xl mx-auto px-4 py-8 pb-36">
        <button
          onClick={() => setCurrentView('MENU')}
          style={{
            display: 'flex', alignItems: 'center', gap: ESPACO.sm,
            marginBottom: ESPACO.xl,
            border: 'none', background: 'transparent', cursor: 'pointer',
            fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
            color: varTema('molduraTextoFraco'),
          }}
        >
          <IconeVoltar size={16} />
          {t.backToMenu}
        </button>

        <Titulo como="h1" tamanho={TIPO.display}>{t.deckBuilder}</Titulo>
        <p style={{
          margin: `${ESPACO.sm}px 0 0`,
          fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
          color: varTema('molduraTextoFraco'),
        }}>
          {t.deckBuilderSub}
        </p>
        <p style={{
          margin: `${ESPACO.xs}px 0 0`,
          fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
          color: varTema('molduraTextoFraco'), opacity: 0.7,
        }}>
          {t.deckClickHint}
        </p>

        <div className="mt-7">
          <Secao titulo={t.deckHeroes} de={herois.length} ate={DECK_RULES.heroSlots}>
            {HEROIS_MONTAVEIS.map(h => {
              const dados = dadosDaCarta(h.id, language);
              if (!dados) return null;
              return (
                <Carta
                  key={h.id}
                  dados={dados}
                  rotulos={t}
                  tamanho="media"
                  copias={herois.filter(x => x === h.id).length}
                  selecionada={herois.includes(h.id)}
                  onClick={() => alternarHeroi(h.id)}
                />
              );
            })}
          </Secao>

          <Secao titulo={t.deckArtifacts} de={artefatos.length} ate={DECK_RULES.artifactSlots}>
            {ARTIFACTS.map(a => {
              const dados = dadosDaCarta(a.id, language);
              if (!dados) return null;
              return (
                <Carta
                  key={a.id}
                  dados={dados}
                  rotulos={t}
                  tamanho="media"
                  selecionada={artefatos.includes(a.id)}
                  onClick={() => alternarUnico(a.id, artefatos, setArtefatos)}
                />
              );
            })}
          </Secao>

          <Secao titulo={t.deckSpells} de={feiticos.length} ate={DECK_RULES.spellSlots}>
            {SPELLS.map(sp => {
              const dados = dadosDaCarta(sp.id, language);
              if (!dados) return null;
              return (
                <Carta
                  key={sp.id}
                  dados={dados}
                  rotulos={t}
                  tamanho="media"
                  selecionada={feiticos.includes(sp.id)}
                  onClick={() => alternarUnico(sp.id, feiticos, setFeiticos)}
                />
              );
            })}
          </Secao>
        </div>
      </div>

      {/* Barra fixa: o veredito fica sempre visível, sem rolar de volta. */}
      <motion.div
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        className="fixed bottom-0 inset-x-0 backdrop-blur-xl"
        style={{
          padding: `${ESPACO.md}px ${ESPACO.lg}px`,
          background: varTema('moldura'),
          borderTop: `1px solid ${varTema('molduraAresta')}`,
        }}
      >
        <div
          className="max-w-5xl mx-auto flex flex-wrap items-center"
          style={{ columnGap: ESPACO.xl, rowGap: ESPACO.sm }}
        >
          <div className="flex-1 min-w-[12rem]">
            {pronto ? (
              <p style={{
                margin: 0, fontFamily: TIPO.familia.texto, fontSize: TIPO.corpo,
                fontWeight: TIPO.peso.negro, color: LATAO.claro,
              }}>
                {preencher(t.deckReady, { n: total })}
                <span style={{
                  marginLeft: ESPACO.sm, fontWeight: TIPO.peso.normal,
                  color: varTema('molduraTextoFraco'),
                }}>
                  {t.deckAvgMana} {expectedCardCost(receita).toFixed(1)}
                </span>
              </p>
            ) : (
              <ul style={{
                margin: 0, padding: 0, listStyle: 'none',
                fontFamily: TIPO.familia.texto, fontSize: TIPO.micro,
                fontWeight: TIPO.peso.forte, lineHeight: 1.6,
                color: varTema('molduraTextoFraco'),
              }}>
                {problemas.map((p, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: ESPACO.sm }}>
                    <IconeAlerta size={12} style={{ flexShrink: 0, color: LATAO.claro }} />
                    {textoDoProblema(p)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Botao tom="neutro" onClick={padrao}>{t.deckDefault}</Botao>
          <Botao tom="latao" onClick={salvar} disabled={!pronto}>
            {t.deckSaveAndBack}
          </Botao>
        </div>
      </motion.div>
    </div>
  );
};
